import { useState } from "react";
import { apiFileUrl } from "@courtflex/api";
import { cn } from "@courtflex/ui";

/** A payment screenshot. It only loads for people allowed to see it, and opens full size in a new tab. */
export function ReceiptImage({
  url,
  name,
  className,
  imageClassName,
}: {
  url: string;
  name: string;
  className?: string;
  imageClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = apiFileUrl(url);

  if (failed) {
    return (
      <p className="rounded-2xl border border-line/15 bg-court-deep/40 p-4 text-sm text-line-dim">
        The receipt couldn't load. Check your connection, then open it again.
      </p>
    );
  }

  return (
    <a
      href={src}
      target="_blank"
      rel="noreferrer"
      className={cn("block overflow-hidden rounded-2xl border border-line/15 bg-white/95 p-2", className)}
    >
      <img
        src={src}
        alt={`${name}'s payment receipt`}
        onError={() => setFailed(true)}
        className={cn("mx-auto max-h-[28rem] w-full rounded-xl object-contain", imageClassName)}
      />
    </a>
  );
}
