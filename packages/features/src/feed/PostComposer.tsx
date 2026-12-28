import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import type { FeedCategory, FeedIdentity, FeedOptions, FeedVisibility } from "@courtflex/api";
import { ApiError, useCreatePost } from "@courtflex/api";
import { Button, Field, Select, Sheet, Textarea, useOnline, useToast } from "@courtflex/ui";
import { categoryLabels, exactTime, visibilityLabels } from "./feed-rules";
import { shrinkPhoto } from "./shrink-photo";

const MAX_PHOTOS = 4;
const MAX_LENGTH = 2000;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

const identityKey = (identity: FeedIdentity) => `${identity.type}:${identity.id}`;

/** A venue or a club wants to be seen, so its posts start open. People's own posts start with members. */
const usualVisibility = (identity: FeedIdentity): FeedVisibility =>
  identity.type === "user" ? "members" : "public";

export function PostComposer({
  open,
  onClose,
  options,
}: {
  open: boolean;
  onClose: () => void;
  options: FeedOptions;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="New post">
      {options.identities[0] && (
        <ComposerForm options={options} first={options.identities[0]} onDone={onClose} />
      )}
    </Sheet>
  );
}

interface Photo {
  file: File;
  preview: string;
}

function ComposerForm({
  options,
  first,
  onDone,
}: {
  options: FeedOptions;
  first: FeedIdentity;
  onDone: () => void;
}) {
  const [asKey, setAsKey] = useState(identityKey(first));
  const identity = options.identities.find((row) => identityKey(row) === asKey) ?? first;
  const [category, setCategory] = useState<FeedCategory>(first.categories[0]!);
  const [visibility, setVisibility] = useState<FeedVisibility>(usualVisibility(first));
  const [body, setBody] = useState("");
  const [eventKey, setEventKey] = useState("");
  const [courtId, setCourtId] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoProblem, setPhotoProblem] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const previews = useRef<string[]>([]);
  const create = useCreatePost();
  const online = useOnline();
  const toast = useToast();
  const error = create.error instanceof ApiError ? create.error : null;
  const photoError =
    photoProblem ??
    (error && Object.entries(error.errors).find(([name]) => name.startsWith("images"))?.[1][0]) ??
    null;

  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const postAs = (key: string) => {
    const next = options.identities.find((row) => identityKey(row) === key);
    if (!next) return;
    setAsKey(key);
    setCategory(next.categories.includes(category) ? category : next.categories[0]!);
    setVisibility(usualVisibility(next));
    setEventKey("");
    setCourtId("");
  };

  const addPhotos = async (files: File[]) => {
    setPhotoProblem(null);
    if (files.some((file) => !PHOTO_TYPES.includes(file.type))) {
      setPhotoProblem("Use JPG, PNG or WebP photos.");
      return;
    }
    const room = MAX_PHOTOS - photos.length;
    if (files.length > room) setPhotoProblem(`Add up to ${MAX_PHOTOS} photos.`);
    setPreparing(true);
    const ready: Photo[] = [];
    // One at a time: several full-size photos at once can run a phone out of memory.
    for (const file of files.slice(0, room)) {
      const small = await shrinkPhoto(file);
      const preview = URL.createObjectURL(small);
      previews.current.push(preview);
      ready.push({ file: small, preview });
    }
    setPhotos((current) => [...current, ...ready]);
    setPreparing(false);
  };

  const publish = () => {
    const event = identity.events.find((row) => `${row.type}:${row.id}` === eventKey);
    create.mutate(
      {
        author_type: identity.type,
        author_id: identity.id,
        category,
        body: body.trim(),
        visibility,
        event: event ?? null,
        court_id: courtId || null,
        images: photos.map((photo) => photo.file),
      },
      {
        onSuccess: () => {
          toast({ tone: "success", message: "Posted." });
          onDone();
        },
      },
    );
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        publish();
      }}
    >
      {options.identities.length > 1 && (
        <Field label="Post as">
          {(props) => (
            <Select {...props} value={asKey} onChange={(e) => postAs(e.target.value)}>
              {options.identities.map((row) => (
                <option key={identityKey(row)} value={identityKey(row)}>
                  {row.type === "user" ? `${row.name} (you)` : row.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}

      {identity.categories.length > 1 && (
        <Field label="Type" error={error?.field("category")}>
          {(props) => (
            <Select {...props} value={category} onChange={(e) => setCategory(e.target.value as FeedCategory)}>
              {identity.categories.map((value) => (
                <option key={value} value={value}>
                  {categoryLabels[value]}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}

      <Field
        label="What do you want to say?"
        error={error?.field("body")}
        hint={body.length > MAX_LENGTH - 200 ? `${MAX_LENGTH - body.length} characters left` : undefined}
      >
        {(props) => (
          <Textarea
            {...props}
            rows={5}
            maxLength={MAX_LENGTH}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        )}
      </Field>

      <div>
        <input
          ref={picker}
          type="file"
          multiple
          accept={PHOTO_TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            if (files.length > 0) void addPhotos(files);
          }}
        />
        {photos.length > 0 && (
          <ul className="mb-3 grid grid-cols-4 gap-2">
            {photos.map((photo, index) => (
              <li key={photo.preview} className="relative">
                <img src={photo.preview} alt="" className="aspect-square w-full rounded-xl object-cover" />
                <button
                  type="button"
                  aria-label={`Remove photo ${index + 1}`}
                  onClick={() => setPhotos((current) => current.filter((row) => row !== photo))}
                  className="absolute -top-2 -right-2 grid size-9 place-items-center rounded-full border border-line/20 bg-court-raised text-line"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        {photos.length < MAX_PHOTOS && (
          <Button size="sm" loading={preparing} onClick={() => picker.current?.click()}>
            <ImagePlus className="size-4" aria-hidden />
            Add photos
          </Button>
        )}
        {photoError && (
          <p role="alert" className="mt-2 text-xs font-medium text-signal-red">
            {photoError}
          </p>
        )}
      </div>

      {identity.events.length > 0 && (
        <Field label="Link an event (optional)" error={error?.field("event_id")}>
          {(props) => (
            <Select {...props} value={eventKey} onChange={(e) => setEventKey(e.target.value)}>
              <option value="">No event</option>
              {identity.events.map((row) => (
                <option key={`${row.type}:${row.id}`} value={`${row.type}:${row.id}`}>
                  {row.title}
                  {row.starts_at ? `, ${exactTime(row.starts_at)}` : ""}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}

      {identity.courts.length > 0 && (
        <Field label="Link a court (optional)" error={error?.field("court_id")}>
          {(props) => (
            <Select {...props} value={courtId} onChange={(e) => setCourtId(e.target.value)}>
              <option value="">No court</option>
              {identity.courts.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}

      <Field label="Who can see it" error={error?.field("visibility")}>
        {(props) => (
          <Select
            {...props}
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as FeedVisibility)}
          >
            {(["public", "members", ...(identity.type === "club" ? (["club"] as const) : [])] as const).map(
              (value) => (
                <option key={value} value={value}>
                  {visibilityLabels[value]}
                </option>
              ),
            )}
          </Select>
        )}
      </Field>

      {create.error && !(error && Object.keys(error.errors).length > 0) && (
        <p role="alert" className="text-sm font-medium text-signal-red">
          {create.error.message}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button onClick={onDone}>Cancel</Button>
        <Button
          type="submit"
          variant="primary"
          disabled={!body.trim() || !online || preparing}
          loading={create.isPending}
        >
          Post
        </Button>
      </div>
    </form>
  );
}
