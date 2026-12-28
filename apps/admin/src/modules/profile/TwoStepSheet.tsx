import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { ApiError, useTwoStepConfirm, useTwoStepDisable, useTwoStepSetup } from "@courtflex/api";
import { QrCode } from "@courtflex/features";
import { Button, Field, Input, Sheet, useOnline, useToast } from "@courtflex/ui";

/** The profile's two-step sign-in row, and the sheet that turns it on or off. */
export function TwoStepSection({ enabled }: { enabled: boolean }) {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const done = (message: string) => {
    toast({ tone: "success", message });
    setOpen(false);
  };

  return (
    <div>
      <dt className="text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">Two-step sign-in</dt>
      <dd className="mt-1.5 flex flex-col items-start gap-2">
        <p className="text-sm text-line-dim">
          {enabled
            ? "On. Signing in needs a code from your authenticator app."
            : "Off. Turn it on so a stolen password isn't enough to get in."}
        </p>
        <Button variant={enabled ? "secondary" : "primary"} size="sm" onClick={() => setOpen(true)}>
          <ShieldCheck className="size-4" aria-hidden />
          {enabled ? "Turn off" : "Turn on"}
        </Button>
      </dd>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={enabled ? "Turn off two-step sign-in" : "Turn on two-step sign-in"}
        description={
          enabled
            ? "After this, your password alone signs you in."
            : "You need an authenticator app, like Google Authenticator or Microsoft Authenticator."
        }
      >
        {open &&
          (enabled ? (
            <TurnOff onDone={() => done("Two-step sign-in is off.")} />
          ) : (
            <TurnOn onDone={() => done("Two-step sign-in is on.")} />
          ))}
      </Sheet>
    </div>
  );
}

const problem = (error: unknown, field: string) =>
  error instanceof ApiError ? error.field(field) : undefined;

/** What went wrong when it isn't about one of the fields. */
function General({ error, fields }: { error: Error | null; fields: string[] }) {
  if (!error || fields.some((f) => problem(error, f))) return null;
  return (
    <p role="alert" className="text-sm text-signal-red">
      {error.message}
    </p>
  );
}

function PasswordField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <Field label="Current password" error={error}>
      {(p) => (
        <Input
          {...p}
          type="password"
          autoComplete="current-password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </Field>
  );
}

function CodeField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <Field label="6-digit code" error={error}>
      {(p) => (
        <Input
          {...p}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </Field>
  );
}

function TurnOn({ onDone }: { onDone: () => void }) {
  const setup = useTwoStepSetup();
  const confirm = useTwoStepConfirm();
  const online = useOnline();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");

  if (!setup.data) {
    return (
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          setup.mutate({ current_password: password });
        }}
      >
        <PasswordField
          value={password}
          onChange={setPassword}
          error={problem(setup.error, "current_password")}
        />
        <General error={setup.error} fields={["current_password"]} />
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={setup.isPending}
          disabled={!online || !password}
        >
          Continue
        </Button>
      </form>
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        confirm.mutate({ code }, { onSuccess: onDone });
      }}
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <QrCode
          value={setup.data.uri}
          size={200}
          className="w-48"
          alt="QR code to scan with your authenticator app"
        />
        <p className="text-sm text-line-dim">Scan this with your authenticator app, or type in this key:</p>
        <code className="rounded-lg bg-court-raised/50 px-3 py-2 text-sm break-all select-all">
          {setup.data.secret}
        </code>
      </div>
      <CodeField value={code} onChange={setCode} error={problem(confirm.error, "code")} />
      <General error={confirm.error} fields={["code"]} />
      <p className="text-sm text-line-dim">
        If you lose your phone, someone with access to the server can turn this off for you.
      </p>
      <Button
        type="submit"
        variant="primary"
        size="lg"
        loading={confirm.isPending}
        disabled={!online || !code.trim()}
      >
        Turn on
      </Button>
    </form>
  );
}

function TurnOff({ onDone }: { onDone: () => void }) {
  const disable = useTwoStepDisable();
  const online = useOnline();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        disable.mutate({ current_password: password, code }, { onSuccess: onDone });
      }}
    >
      <PasswordField
        value={password}
        onChange={setPassword}
        error={problem(disable.error, "current_password")}
      />
      <CodeField value={code} onChange={setCode} error={problem(disable.error, "code")} />
      <General error={disable.error} fields={["current_password", "code"]} />
      <Button
        type="submit"
        variant="primary"
        size="lg"
        loading={disable.isPending}
        disabled={!online || !password || !code.trim()}
      >
        Turn off
      </Button>
    </form>
  );
}
