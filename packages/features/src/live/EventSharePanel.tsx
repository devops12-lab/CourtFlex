import { useState } from "react";
import { Check, Copy, Globe } from "lucide-react";
import type { EventKind } from "@courtflex/api";
import { useEventShare, useUpdateEventShare } from "@courtflex/api";
import { Button, ErrorState, Sheet, Skeleton, useOnline, useToast } from "@courtflex/ui";
import { EventAccessField } from "../events/EventAccessField";
import { EventInvites } from "../events/EventInvites";
import { QrCode } from "../QrCode";

/** The host's button for sharing: who can find the event, invites, its links and QR code. */
export function EventShareButton({
  kind,
  eventId,
  className,
}: {
  kind: EventKind;
  eventId: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="secondary" className={className} onClick={() => setOpen(true)}>
        <Globe className="size-4" aria-hidden />
        Share and live page
      </Button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Share and live page"
        description="Who can find this event, and the links people join and follow it with."
      >
        {open && <SharePanel kind={kind} eventId={eventId} />}
      </Sheet>
    </>
  );
}

function SharePanel({ kind, eventId }: { kind: EventKind; eventId: string }) {
  const share = useEventShare(kind, eventId);
  const update = useUpdateEventShare(kind, eventId);
  const online = useOnline();
  const toast = useToast();
  if (share.isPending) return <Skeleton className="h-72 rounded-2xl" />;
  if (share.error) return <ErrorState message={share.error.message} onRetry={() => void share.refetch()} />;

  const { url, visibility } = share.data;
  // An older server only knows who can watch.
  const access = share.data.access ?? visibility;
  const type = kind === "session" ? "open_play" : "tournament";
  const isMembersBoard = access === "public" && visibility === "private";

  return (
    <div className="flex flex-col gap-5">
      <EventAccessField
        value={access}
        legend="Who can find, join and watch"
        disabled={update.isPending || !online}
        onChange={(value) =>
          update.mutate(value, {
            onSuccess: () => toast({ tone: "success", message: "Saved who can find it." }),
            onError: (e) => toast({ tone: "error", message: e.message }),
          })
        }
      />

      {access === "private" && <EventInvites type={type} eventId={eventId} />}

      {isMembersBoard && (
        <p className="rounded-xl border border-line/12 px-3 py-2.5 text-sm text-line-dim">
          Anyone can find this session, but only members can join, so its live page stays with the players and
          the staff.
        </p>
      )}

      {share.data.page_url && <ShareLink label="Link to join" url={share.data.page_url} />}

      {url && (
        <div className="flex flex-col gap-3">
          <ShareLink label="Live page link" url={url} />
          <QrCode value={url} size={224} alt="QR code that opens the live page" className="self-center" />
          <p className="text-center text-xs text-line-dim">
            Show this at the venue so people can follow courts, scores and standings.
          </p>
        </div>
      )}
    </div>
  );
}

function ShareLink({ label, url }: { label: string; url: string }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ tone: "error", message: "Couldn't copy the link. Press and hold it to copy." });
    }
  };
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <h3 className="text-sm font-bold">{label}</h3>
      <p className="rounded-xl border border-line/12 bg-court-deep/30 px-3 py-2.5 text-xs [overflow-wrap:anywhere] select-all">
        {url}
      </p>
      <Button
        size="sm"
        className="self-start"
        aria-label={copied ? "Copied" : `Copy link: ${label}`}
        onClick={() => void copy()}
      >
        {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {copied ? "Copied" : "Copy link"}
      </Button>
    </div>
  );
}
