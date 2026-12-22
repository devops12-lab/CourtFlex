import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { Check, UserRound } from "lucide-react";
import type { UserGender } from "@courtflex/api";
import { ApiError, useMe, useSetGender } from "@courtflex/api";
import { Button, cn, Skeleton } from "@courtflex/ui";
import { joinAside, AuthShell } from "./auth/AuthShell";
import { PlayerAvatar } from "../components/PlayerAvatar";

/** Keep the post-gate destination on this site. */
const safeNext = (next: string | null) =>
  next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : null;

const choices: Array<{ value: UserGender; label: string; blurb: string }> = [
  { value: "male", label: "Male", blurb: "Your default avatar shows the male player." },
  { value: "female", label: "Female", blurb: "Your default avatar shows the female player." },
];

/**
 * The one-time male/female choice (`needs_gender` on Me). The server derives
 * the default avatar from it, so there is nothing else to pick here.
 */
export function GenderPage() {
  const me = useMe();
  const setGender = useSetGender();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const [selected, setSelected] = useState<UserGender | null>(null);

  if (me.isPending) return <Skeleton className="m-6 h-40" />;
  if (!me.data) return <Navigate to="/login" replace />;
  // Anything but a player owing the choice goes straight through.
  if (!me.data.needs_gender) return <Navigate to={next ?? "/home"} replace />;

  const error = setGender.error;
  const err = error instanceof ApiError ? error.field("gender") : undefined;

  return (
    <AuthShell
      wide
      aside={joinAside}
      title="One last thing"
      intro="Choose your gender so CourtFlex can show the right default avatar whenever you have no photo."
    >
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!selected) return;
          setGender.mutate(
            { gender: selected },
            { onSuccess: () => navigate(next ?? "/home", { replace: true }) },
          );
        }}
      >
        <div role="radiogroup" aria-label="Gender" className="grid gap-3 sm:grid-cols-2">
          {choices.map((choice) => {
            const active = selected === choice.value;
            return (
              <label
                key={choice.value}
                className={cn(
                  "relative cursor-pointer rounded-2xl border p-5 text-center transition-colors",
                  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
                  active
                    ? "border-ball/60 bg-ball/10"
                    : "border-line/12 bg-court-deep/30 hover:border-line/30 hover:bg-court-raised/50",
                )}
              >
                <input
                  type="radio"
                  name="gender"
                  value={choice.value}
                  checked={active}
                  onChange={() => setSelected(choice.value)}
                  className="sr-only"
                />
                {active && (
                  <span className="absolute top-3 right-3 grid size-5 place-items-center rounded-full bg-ball text-ball-ink">
                    <Check className="size-3" aria-hidden />
                  </span>
                )}
                <span className="flex justify-center">
                  <PlayerAvatar name={me.data.name} style={choice.value} size="xl" />
                </span>
                <span className="mt-3 flex items-center justify-center gap-1.5 text-base font-bold">
                  <UserRound className="size-4 text-line-dim" aria-hidden />
                  {choice.label}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-line-dim">{choice.blurb}</span>
              </label>
            );
          })}
        </div>

        {err && <p className="text-sm text-signal-red">{err}</p>}
        {error && !(error instanceof ApiError && error.status === 422) && (
          <p role="alert" className="text-sm text-signal-red">
            {error.message}
          </p>
        )}

        <Button type="submit" variant="primary" size="lg" loading={setGender.isPending} disabled={!selected}>
          Save and continue
        </Button>
      </form>
    </AuthShell>
  );
}
