import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, Eye, EyeOff, Globe, Link2, Printer, Share2 } from "lucide-react";
import type { BracketVisibility } from "@courtflex/api";
import { Button, cn, Sheet } from "@courtflex/ui";

export function ShareBracketSheet({
  open,
  onClose,
  title,
  shareUrl,
  visibility,
  canManage,
  busy,
  onPublish,
  onUnpublish,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  shareUrl: string;
  visibility: BracketVisibility;
  canManage?: boolean;
  busy?: boolean;
  onPublish?: (visibility: "public" | "unlisted") => void;
  onUnpublish?: () => void;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !shareUrl) return;
    let active = true;
    void QRCode.toDataURL(shareUrl, { width: 280, margin: 2 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [open, shareUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in insecure contexts.
    }
  };

  const handleWebShare = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, url: shareUrl });
      } catch {
        // User cancelled share sheet.
      }
    } else {
      await handleCopy();
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-qr.png`;
    link.click();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Share Live Bracket"
      description="Share a read-only live link or print a venue QR code for players and spectators."
    >
      <div className="flex flex-col gap-5">
        {canManage && (
          <div className="rounded-xl border border-line/12 bg-court-deep/35 p-3.5">
            <p className="text-xs font-bold tracking-wider text-line-dim uppercase">Visibility</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={visibility === "public" ? "primary" : "secondary"}
                disabled={busy}
                onClick={() => onPublish?.("public")}
              >
                <Globe className="size-3.5" aria-hidden />
                Public
              </Button>
              <Button
                size="sm"
                variant={visibility === "unlisted" ? "primary" : "secondary"}
                disabled={busy}
                onClick={() => onPublish?.("unlisted")}
              >
                <Link2 className="size-3.5" aria-hidden />
                Unlisted link
              </Button>
              <Button
                size="sm"
                variant={visibility === "private" ? "primary" : "ghost"}
                disabled={busy}
                onClick={() => onUnpublish?.()}
              >
                <EyeOff className="size-3.5" aria-hidden />
                Private
              </Button>
            </div>
            <p className="mt-2 text-xs text-line-dim">
              {visibility === "public" && "Anyone with the link can view live results without signing in."}
              {visibility === "unlisted" && "Only people with this tokenized share link can view the bracket."}
              {visibility === "private" && "Public sharing is disabled. Only authorized organizers and staff can view."}
            </p>
          </div>
        )}

        {visibility !== "private" ? (
          <>
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold tracking-wider text-line-dim uppercase" htmlFor="share-bracket-url">
                Public URL
              </label>
              <div className="flex gap-2">
                <input
                  id="share-bracket-url"
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="min-w-0 flex-1 rounded-lg border border-line/15 bg-court-surface px-3 py-2 text-xs font-mono text-line"
                />
                <Button size="sm" variant="secondary" onClick={() => void handleCopy()}>
                  {copied ? <Check className="size-3.5 text-success" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
            </div>

            {qrDataUrl && (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-line/12 bg-white p-5 text-slate-900">
                <img src={qrDataUrl} alt={`QR code for ${title}`} className="size-52" width={208} height={208} />
                <p className="text-center text-xs font-semibold">
                  Scan at the venue to follow live scores
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="primary" onClick={() => void handleWebShare()}>
                <Share2 className="size-3.5" aria-hidden />
                Share link
              </Button>
              {qrDataUrl && (
                <Button size="sm" variant="secondary" onClick={handleDownloadQr}>
                  <Download className="size-3.5" aria-hidden />
                  Download QR
                </Button>
              )}
              <Button size="sm" variant="secondary" onClick={() => window.print()}>
                <Printer className="size-3.5" aria-hidden />
                Print bracket
              </Button>
              <a
                href={shareUrl}
                target="_blank"
                rel="noreferrer"
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-lg border border-line/15 px-3 text-xs font-semibold text-line transition-colors hover:bg-court-raised",
                )}
              >
                <Eye className="size-3.5" aria-hidden />
                Open public view
              </a>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-line/12 bg-court-deep/30 p-4 text-sm text-line-dim">
            Publish this bracket as <strong>Public</strong> or <strong>Unlisted</strong> above to generate a live share link and QR code.
          </div>
        )}
      </div>
    </Sheet>
  );
}
