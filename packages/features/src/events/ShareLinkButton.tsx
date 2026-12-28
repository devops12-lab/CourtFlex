import { Share2 } from "lucide-react";
import { Button, useToast } from "@courtflex/ui";

/** Shares a page with the phone's own share menu, or copies its link. */
export function ShareLinkButton({
  title,
  path,
  className,
}: {
  title: string;
  path: string;
  className?: string;
}) {
  const toast = useToast();
  const share = async () => {
    const url = new URL(path, window.location.origin).toString();
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        // Closing the menu isn't a problem to report.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast({ tone: "success", message: "Link copied." });
    } catch {
      toast({ tone: "error", message: "Couldn't copy the link on this device." });
    }
  };
  return (
    <Button size="sm" className={className} onClick={() => void share()}>
      <Share2 className="size-4" aria-hidden />
      Share
    </Button>
  );
}
