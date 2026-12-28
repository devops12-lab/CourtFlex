import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, ShieldAlert, Star, Trash2, X } from "lucide-react";
import type { CourtDetail, CourtImage } from "@courtflex/api";
import { useAddCourtImages, useDeleteCourtImage, useReorderCourtImages } from "@courtflex/api";
import { Button, useOnline, useToast, ConfirmSheet } from "@courtflex/ui";
import { useClubContext } from "../../app/club-context";
import { FormError } from "../../shared/FormFeedback";

/** The server keeps up to 5 photos per court. */
const MAX_PHOTOS = 5;
/** Matches the server's 10 MB limit, checked up front so huge uploads fail cleanly. */
const MAX_BYTES = 10 * 1024 * 1024;
const RECOMMENDED = "1600 × 1200 px (4:3)";

const megabytes = (bytes: number) => Math.round((bytes / (1024 * 1024)) * 10) / 10;

/**
 * Full gallery manager for a court: upload new photos (with instant previews),
 * inspect full-screen in the CourtFlex frame, set any photo as cover in 1 click,
 * reorder photos, or remove any photo.
 */
export function CourtPhotosTab({ court }: { court: CourtDetail }) {
  const { club, can } = useClubContext();
  const online = useOnline();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<File[]>([]);

  const add = useAddCourtImages(club.id, court.id);
  const remove = useDeleteCourtImage(club.id, court.id);
  const reorder = useReorderCourtImages(club.id, court.id);

  const photos = court.images ?? [];
  const disabled = !can("manageCourts") || club.read_only;
  const busy = add.isPending || remove.isPending || reorder.isPending;
  const error = add.error ?? remove.error ?? reorder.error;

  const previews = useMemo(
    () => pending.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [pending],
  );

  useEffect(() => {
    return () => {
      for (const item of previews) URL.revokeObjectURL(item.url);
    };
  }, [previews]);

  const pick = (files: FileList | null) => {
    if (!files) return;
    const all = Array.from(files);
    const tooBig = all.filter((file) => file.size > MAX_BYTES);
    const fits = all.filter((file) => file.size <= MAX_BYTES);
    if (tooBig.length > 0) {
      toast({
        tone: "error",
        message: `${tooBig.map((file) => `${file.name} (${megabytes(file.size)} MB)`).join(", ")} skipped: each photo must be 10 MB or less.`,
      });
    }
    const room = MAX_PHOTOS - photos.length - pending.length;
    const chosen = fits.slice(0, Math.max(room, 0));
    if (chosen.length < fits.length) {
      toast({
        tone: "error",
        message: `A court holds up to ${MAX_PHOTOS} photos, so only ${Math.max(room, 0)} of those were kept.`,
      });
    }
    setPending((list) => [...list, ...chosen]);
  };

  const upload = () => {
    if (pending.length === 0) return;
    add.mutate(pending, {
      onSuccess: () => {
        setPending([]);
        if (fileInput.current) fileInput.current.value = "";
        toast({ tone: "success", message: "Photos added to the court." });
      },
    });
  };

  const move = (index: number, direction: -1 | 1) => {
    const next = [...photos];
    const target = index + direction;
    const moved = next[index];
    const swapped = next[target];
    if (target < 0 || target >= next.length || !moved || !swapped) return;
    next[index] = swapped;
    next[target] = moved;
    reorder.mutate(next, {
      onSuccess: () => toast({ tone: "success", message: "Photo order saved." }),
    });
  };

  const makeCover = (index: number) => {
    if (index <= 0 || index >= photos.length) return;
    const next = [...photos];
    const [picked] = next.splice(index, 1);
    if (!picked) return;
    next.unshift(picked);
    reorder.mutate(next, {
      onSuccess: () => toast({ tone: "success", message: "Cover photo updated." }),
    });
  };

  const [dropping, setDropping] = useState<CourtImage | null>(null);

  const drop = (image: CourtImage) =>
    remove.mutate(image.id, {
      onSuccess: () => toast({ tone: "success", message: "Photo removed." }),
      onError: (e) => toast({ tone: "error", message: e.message }),
      onSettled: () => setDropping(null),
    });

  return (
    <section className="app-card flex flex-col gap-5 p-5 sm:p-6">
      {dropping && (
        <ConfirmSheet
          open
          onClose={() => setDropping(null)}
          title="Remove this photo?"
          body="Players won't see it anymore. To bring it back you'd have to upload it again."
          confirmLabel="Remove photo"
          keepLabel="Keep photo"
          pending={remove.isPending}
          onConfirm={() => drop(dropping)}
        />
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-[-0.02em]">Court photos</h2>
          <p className="mt-1 max-w-prose text-sm text-line-dim">
            Up to {MAX_PHOTOS} photos. The first photo is the cover players see in search and booking. Tap any
            photo to preview full-screen.
          </p>
        </div>
        <span className="rounded-full border border-line/15 bg-court-deep/40 px-3 py-1 text-xs font-semibold text-line-dim tabular-nums">
          {photos.length} / {MAX_PHOTOS} uploaded
        </span>
      </div>

      {photos.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-line/25 bg-court-deep/30 p-4 text-line-dim">
          <ShieldAlert className="size-5 shrink-0 text-signal-amber" aria-hidden />
          <p className="text-sm">This court has no photos yet, so players see the default court drawing.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
          {photos.map((image, index) => (
            <li key={image.id} className="overflow-hidden rounded-2xl border border-line/15 bg-court-deep/40">
              <div className="relative aspect-4/3">
                <img
                  src={image.url}
                  alt={`${court.name}, view ${index + 1}`}
                  data-preview="true"
                  data-preview-label="Court photo"
                  data-preview-title={`${court.name} · Photo ${index + 1}`}
                  className="size-full cursor-zoom-in object-cover"
                />
                {index === 0 && (
                  <span className="pointer-events-none absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-ball px-2.5 py-0.5 text-2xs font-bold tracking-wide text-ball-ink uppercase shadow-sm">
                    <Star className="size-3" fill="currentColor" aria-hidden />
                    Cover
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-1 border-t border-line/10 p-2">
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Move photo ${index + 1} left`}
                    title="Move earlier"
                    disabled={disabled || busy || index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowLeft className="size-4" aria-hidden />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Move photo ${index + 1} right`}
                    title="Move later"
                    disabled={disabled || busy || index === photos.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowRight className="size-4" aria-hidden />
                  </Button>
                  {index > 0 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Set photo ${index + 1} as cover`}
                      title="Set as cover"
                      disabled={disabled || busy}
                      onClick={() => makeCover(index)}
                      className="text-xs text-accent"
                    >
                      <Star className="size-3.5" aria-hidden />
                      Cover
                    </Button>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Remove photo ${index + 1}`}
                  title="Remove photo"
                  disabled={disabled || busy}
                  onClick={() => setDropping(image)}
                >
                  <Trash2 className="size-4 text-signal-red/85" aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!disabled && photos.length < MAX_PHOTOS && (
        <div className="flex flex-col gap-3 border-t border-line/10 pt-5">
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed border-line/25 bg-court-deep/25 px-4 py-6 text-center transition-colors hover:border-ball/50">
            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              className="sr-only"
              onChange={(e) => pick(e.target.files)}
            />
            <ImagePlus className="size-5 text-accent" aria-hidden />
            <span className="font-semibold">Choose court photos</span>
            <span className="text-xs text-line-dim sm:text-sm">
              JPG, PNG or WebP · {RECOMMENDED} recommended · up to 10 MB each ·{" "}
              {Math.max(0, MAX_PHOTOS - photos.length - pending.length)} more fit
            </span>
          </label>

          {previews.length > 0 && (
            <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {previews.map(({ file, url }, index) => (
                <li
                  key={`${file.name}-${index}`}
                  className="relative overflow-hidden rounded-xl border border-ball/35 bg-court-raised/40"
                >
                  <div className="aspect-4/3">
                    <img
                      src={url}
                      alt={file.name}
                      data-no-preview="true"
                      className="size-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs">
                    <span className="truncate font-medium text-line">{file.name}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${file.name} from upload queue`}
                      onClick={() => setPending((list) => list.filter((_, i) => i !== index))}
                      className="grid size-6 shrink-0 place-items-center rounded-full text-line-dim hover:bg-court-deep hover:text-line"
                    >
                      <X className="size-3.5" aria-hidden />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              loading={add.isPending}
              disabled={!online || pending.length === 0}
              onClick={upload}
            >
              Upload {pending.length === 1 ? "1 photo" : `${pending.length} photos`}
            </Button>
            {pending.length > 0 && (
              <Button variant="ghost" disabled={add.isPending} onClick={() => setPending([])}>
                Clear selection
              </Button>
            )}
          </div>
        </div>
      )}

      <FormError error={error} fields={["images"]} />
    </section>
  );
}
