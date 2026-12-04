import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, ShieldAlert, Trash2 } from "lucide-react";
import type { CourtDetail, CourtImage } from "@courtflex/api";
import { useAddCourtImages, useDeleteCourtImage, useReorderCourtImages } from "@courtflex/api";
import { Button, cn, useOnline, useToast } from "@courtflex/ui";
import { useClubContext } from "../../app/club-context";
import { FormError } from "../../shared/FormFeedback";

/** The server keeps a court between 1 and 5 photos. */
const MAX_PHOTOS = 5;
/** Matches the server's rule, checked here so a big phone photo fails up front. */
const MAX_BYTES = 5 * 1024 * 1024;
const RECOMMENDED = "1600 × 1200 px (4:3)";

const megabytes = (bytes: number) => Math.round((bytes / (1024 * 1024)) * 10) / 10;

/**
 * Gallery photos for one court. The first photo is the cover: the order here is
 * what players see in search and on the booking page.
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

  const pick = (files: FileList | null) => {
    if (!files) return;
    const all = Array.from(files);
    const tooBig = all.filter((file) => file.size > MAX_BYTES);
    const fits = all.filter((file) => file.size <= MAX_BYTES);
    if (tooBig.length > 0) {
      toast({
        tone: "error",
        message: `${tooBig.map((file) => `${file.name} (${megabytes(file.size)} MB)`).join(", ")} skipped: each photo must be 5 MB or less. Resize to about ${RECOMMENDED} and try again.`,
      });
    }
    const room = MAX_PHOTOS - photos.length - pending.length;
    const chosen = fits.slice(0, Math.max(room, 0));
    if (chosen.length < fits.length) {
      toast({
        tone: "error",
        message: `A court holds ${MAX_PHOTOS} photos, so only ${Math.max(room, 0)} of those were kept.`,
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

  const drop = (image: CourtImage) =>
    remove.mutate(image.id, {
      onSuccess: () => toast({ tone: "success", message: "Photo removed." }),
    });

  return (
    <section className="app-card flex flex-col gap-5 p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-bold tracking-[-0.02em]">Court photos</h2>
        <p className="mt-1 max-w-prose text-line-dim">
          Up to {MAX_PHOTOS} photos. The first one is the cover players see in search, so use a wide shot of
          the court itself.
        </p>
        <p className="mt-2 max-w-prose text-sm text-line-dim">
          Best quality: {RECOMMENDED}, up to 5 MB each. Phone photos are fine if they are that size or
          smaller; the gallery crops them to 4:3, so keep the court centred.
        </p>
      </div>

      {photos.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-line/25 bg-court-deep/30 p-4 text-line-dim">
          <ShieldAlert className="size-5 shrink-0 text-signal-amber" aria-hidden />
          <p className="text-sm">This court has no photos yet, so players see the plain court drawing.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((image, index) => (
            <li key={image.id} className="overflow-hidden rounded-xl border border-line/15 bg-court-deep/40">
              <div className="relative aspect-4/3">
                <img
                  src={image.url}
                  alt={`${court.name}, angle ${index + 1}`}
                  className="size-full object-cover"
                />
                {index === 0 && (
                  <span className="absolute top-2 left-2 rounded-full bg-ball px-2 py-0.5 text-[0.65rem] font-bold tracking-wide text-ball-ink uppercase">
                    Cover
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-1 border-t border-line/10 p-1.5">
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Move photo ${index + 1} earlier`}
                    disabled={disabled || busy || index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowLeft className="size-4" aria-hidden />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Move photo ${index + 1} later`}
                    disabled={disabled || busy || index === photos.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowRight className="size-4" aria-hidden />
                  </Button>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Remove photo ${index + 1}`}
                  disabled={disabled || busy || photos.length <= 1}
                  onClick={() => drop(image)}
                >
                  <Trash2
                    className={cn("size-4", photos.length > 1 ? "text-signal-red/80" : "")}
                    aria-hidden
                  />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!disabled && photos.length < MAX_PHOTOS && (
        <div className="flex flex-col gap-3 border-t border-line/10 pt-5">
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-line/25 bg-court-deep/25 px-4 py-6 text-center hover:border-ball/50">
            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              className="sr-only"
              onChange={(e) => pick(e.target.files)}
            />
            <ImagePlus className="size-5 text-accent" aria-hidden />
            <span className="font-semibold">Choose photos</span>
            <span className="text-sm text-line-dim">
              JPG, PNG or WebP · {RECOMMENDED} recommended · up to 5 MB each ·{" "}
              {MAX_PHOTOS - photos.length - pending.length} more fit
            </span>
          </label>

          {pending.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {pending.map((file, index) => (
                <li
                  key={`${file.name}-${index}`}
                  className="flex items-center gap-2 rounded-full border border-line/20 bg-court-raised/40 py-1 pr-1 pl-3 text-sm"
                >
                  <span className="max-w-40 truncate">{file.name}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Drop ${file.name}`}
                    onClick={() => setPending((list) => list.filter((_, i) => i !== index))}
                  >
                    ×
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <div>
            <Button
              variant="primary"
              loading={add.isPending}
              disabled={!online || pending.length === 0}
              onClick={upload}
            >
              Add {pending.length === 1 ? "photo" : `${pending.length} photos`}
            </Button>
          </div>
        </div>
      )}

      <FormError error={error} fields={["images"]} />
    </section>
  );
}
