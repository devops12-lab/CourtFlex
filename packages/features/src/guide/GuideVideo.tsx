import { useState } from "react";
import { Play } from "lucide-react";
import { Button, Sheet, useOnline } from "@courtflex/ui";
import type { GuideFilm } from "./types";

/** A tutorial film. Nothing is downloaded until someone presses play. */
export function GuideVideo({
  video,
  open,
  onClose,
}: {
  video: GuideFilm;
  open: boolean;
  onClose: () => void;
}) {
  const online = useOnline();
  const [failed, setFailed] = useState(false);
  const src = `/guides/${video.file}`;
  return (
    <Sheet open={open} onClose={onClose} title={video.title} description={video.about} wide>
      {!online ? (
        <p role="status" className="rounded-2xl border border-line/12 p-4 text-sm">
          You&apos;re offline, and the video isn&apos;t kept on this device. Connect to the internet to watch
          it.
        </p>
      ) : failed ? (
        <p role="alert" className="rounded-2xl border border-line/12 p-4 text-sm">
          The video couldn&apos;t be loaded. Close this and try again in a moment.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          <video
            controls
            playsInline
            preload="none"
            poster={`${src}.jpg`}
            aria-label={video.title}
            className="aspect-video w-full rounded-2xl bg-black"
            onError={() => setFailed(true)}
          >
            <source src={`${src}.mp4`} type="video/mp4" onError={() => setFailed(true)} />
            {/* The captions are in the picture too, so these are off until someone wants them larger. */}
            <track kind="captions" src={`${src}.vtt`} srcLang="en" label="English" />
          </video>
          <p className="text-sm text-line-dim sm:hidden">
            Easier to read: turn your phone sideways and open the video in full screen.
          </p>
        </div>
      )}
    </Sheet>
  );
}

export function WatchButton({ onClick }: { onClick: () => void }) {
  return (
    <Button size="sm" onClick={onClick}>
      <Play className="size-3.5" aria-hidden />
      Watch the video
    </Button>
  );
}
