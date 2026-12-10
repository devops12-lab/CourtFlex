import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import type { LucideIcon } from "lucide-react";
import {
  ArrowUpRight,
  BadgeCheck,
  Check,
  Eye,
  Globe2,
  Info,
  LocateFixed,
  LockKeyhole,
  MapPin,
  MapPinned,
  Moon,
  ShieldCheck,
  Sun,
  Sunrise,
  UserRound,
  Users,
} from "lucide-react";
import type {
  AvatarFrame,
  AvatarStyle,
  PlayFormat,
  PlayTime,
  PlayerProfile,
  SkillLevel,
  UserGender,
} from "@courtflex/api";
import {
  ApiError,
  useProfile,
  useRemoveAvatar,
  useReverseGeo,
  useSaveLocation,
  useSaveProfile,
  useUploadAvatar,
} from "@courtflex/api";
import {
  AvatarPreview,
  Button,
  cn,
  ErrorState,
  Field,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
  useOnline,
  useToast,
} from "@courtflex/ui";
import { ImagePicker, skillLabels } from "@courtflex/features";
import { PageBack } from "../components/PageBack";
import { AVATAR_FRAMES, PlayerAvatar } from "../components/PlayerAvatar";
import { LocationPicker } from "./LocationPicker";
import { skillDescriptions } from "./OnboardingPage";

type Visibility = PlayerProfile["visibility"];

const formats: Array<{ value: PlayFormat; label: string; note: string }> = [
  { value: "doubles", label: "Doubles", note: "Play with a partner" },
  { value: "singles", label: "Singles", note: "One-on-one games" },
];

const times: Array<{ value: PlayTime; label: string; icon: LucideIcon }> = [
  { value: "morning", label: "Mornings", icon: Sunrise },
  { value: "afternoon", label: "Afternoons", icon: Sun },
  { value: "evening", label: "Evenings", icon: Moon },
];

const visibilityOptions: Array<{
  value: Visibility;
  label: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    value: "public",
    label: "Everyone",
    description: "Players and clubs can find your card and match history.",
    icon: Globe2,
  },
  {
    value: "members",
    label: "My clubs",
    description: "Only players in your clubs can see your profile.",
    icon: Users,
  },
  {
    value: "private",
    label: "Only me",
    description: "Your card and games stay private.",
    icon: LockKeyhole,
  },
];

const timeLabels: Record<PlayTime, string> = {
  morning: "Mornings",
  afternoon: "Afternoons",
  evening: "Evenings",
};

export function EditProfilePage() {
  const profile = useProfile();

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageBack to="/me">Profile &amp; games</PageBack>
      <PageHeader
        eyebrow={
          <>
            <UserRound className="size-3.5" aria-hidden />
            Profile settings
          </>
        }
        title="Your player card"
        description="Choose how you show up on court, who sees your card, and where your games count."
        actions={
          <Link
            to="/players/me"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line/25 bg-court-raised/45 px-5 text-sm font-semibold transition hover:border-line/40 hover:bg-court-raised"
          >
            View my stats
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        }
      />

      {profile.isPending && <ProfileSkeleton />}
      {profile.error && (
        <div className="mt-6">
          <ErrorState message={profile.error.message} onRetry={() => profile.refetch()} />
        </div>
      )}
      {profile.data && <ProfileEditor profile={profile.data} />}
    </div>
  );
}

function ProfileEditor({ profile }: { profile: PlayerProfile }) {
  const save = useSaveProfile();
  const upload = useUploadAvatar();
  const remove = useRemoveAvatar();
  const toast = useToast();
  const online = useOnline();
  const [name, setName] = useState(profile.display_name);
  const [gender, setGender] = useState<UserGender | "">(profile.gender ?? "");
  const [avatar, setAvatar] = useState(profile.avatar_url);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarStyle, setAvatarStyle] = useState<AvatarStyle>(profile.avatar_style ?? "male");
  const [avatarFrame, setAvatarFrame] = useState<AvatarFrame>(profile.avatar_frame ?? "classic");
  const [skill, setSkill] = useState<SkillLevel>(profile.skill_level);
  const [bio, setBio] = useState(profile.bio);
  const [playFormats, setPlayFormats] = useState<PlayFormat[]>(profile.play_formats);
  const [preferredTimes, setPreferredTimes] = useState<PlayTime[]>(profile.preferred_times);
  const [visibility, setVisibility] = useState<Visibility>(profile.visibility);
  const saving = save.isPending || upload.isPending || remove.isPending;
  const avatarError = upload.error ?? remove.error;
  const err = (field: string) => (save.error instanceof ApiError ? save.error.field(field) : undefined);
  const toggle = <T,>(list: T[], value: T) =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

  return (
    <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-6">
      <ProfilePreview
        name={name}
        avatar={avatar}
        avatarStyle={avatarStyle}
        avatarFrame={avatarFrame}
        skill={skill}
        bio={bio}
        formats={playFormats}
        times={preferredTimes}
        visibility={visibility}
        home={profile.home}
        locationVerified={profile.location_verified}
        className="lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1"
      />

      <form
        noValidate
        className="app-panel overflow-hidden lg:col-start-1 lg:row-start-1"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!online) return;
          try {
            if (avatarFile) {
              await upload.mutateAsync(avatarFile);
              setAvatarFile(null);
            } else if (!avatar && profile.avatar_url) {
              await remove.mutateAsync();
            }
          } catch {
            return;
          }
          save.mutate(
            {
              display_name: name,
              gender: gender || null,
              avatar_style: avatarStyle,
              avatar_frame: avatarFrame,
              skill_level: skill,
              bio,
              play_formats: playFormats,
              preferred_times: preferredTimes,
              visibility,
            },
            { onSuccess: () => toast({ tone: "success", message: "Profile saved." }) },
          );
        }}
      >
        <FormSection
          eyebrow="Identity"
          title="How you show up"
          description="Your photo and name appear on your player card, match sheets and leaderboards."
        >
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-start">
            <div className="rounded-2xl border border-line/10 bg-court-deep/25 p-4">
              <ImagePicker
                label="Profile photo"
                hint="PNG, JPG or WebP up to 2 MB."
                value={avatar}
                onChange={(value) => {
                  setAvatar(value);
                  if (!value) setAvatarFile(null);
                }}
                onFile={setAvatarFile}
                shape="circle"
                maxBytes={2_000_000}
                disabled={!online}
                error={avatarError instanceof ApiError ? avatarError.message : undefined}
              />
            </div>

            <div>
              <p className="text-sm font-semibold">Default avatar</p>
              <p className="mt-1 text-sm leading-relaxed text-line-dim">
                Shown whenever you remove your photo.
              </p>
              <div role="group" aria-label="Default avatar" className="mt-2.5 grid grid-cols-2 gap-2">
                <AvatarChoice
                  selected={avatarStyle === "male"}
                  onClick={() => setAvatarStyle("male")}
                  label="Male"
                  name={name}
                  style="male"
                />
                <AvatarChoice
                  selected={avatarStyle === "female"}
                  onClick={() => setAvatarStyle("female")}
                  label="Female"
                  name={name}
                  style="female"
                />
              </div>
              {err("avatar_style") && <p className="mt-2 text-sm text-signal-red">{err("avatar_style")}</p>}
            </div>
          </div>

          <div className="mt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="text-sm font-semibold">Avatar frame</p>
                <p className="mt-0.5 text-sm leading-relaxed text-line-dim">
                  Pick a signature frame for your player card, stats, and rankings.
                </p>
              </div>
              <span className="rounded-full border border-ball/25 bg-ball/10 px-2.5 py-0.5 text-[0.65rem] font-bold tracking-[0.08em] text-accent uppercase">
                5 designs
              </span>
            </div>
            <div
              role="radiogroup"
              aria-label="Avatar frame"
              className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5"
            >
              {AVATAR_FRAMES.map((option) => {
                const active = avatarFrame === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setAvatarFrame(option.id)}
                    className={cn(
                      "group relative flex flex-col items-center gap-2 rounded-2xl border p-3 text-center transition-all duration-200",
                      active
                        ? "border-ball/60 bg-ball/10 shadow-[0_12px_28px_-16px_rgb(252_191_14/0.55)]"
                        : "border-line/12 bg-court-deep/30 hover:border-line/30 hover:bg-court-raised/50",
                    )}
                  >
                    {active && (
                      <span className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-ball text-ball-ink shadow-xs">
                        <Check className="size-3" aria-hidden />
                      </span>
                    )}
                    <PlayerAvatar
                      name={name || "Player"}
                      src={avatar}
                      style={avatarStyle}
                      frame={option.id}
                      size="md"
                    />
                    <span className="min-w-0">
                      <span className={cn("block text-xs font-bold", active ? "text-accent" : "text-line")}>
                        {option.label}
                      </span>
                      <span className="mt-0.5 block text-[0.65rem] leading-tight text-line-dim">
                        {option.tagline}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            {err("avatar_frame") && <p className="mt-2 text-sm text-signal-red">{err("avatar_frame")}</p>}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Name other players see" error={err("display_name")}>
              {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} />}
            </Field>
            <Field label="Gender" hint="Optional." error={err("gender")}>
              {(p) => (
                <Select {...p} value={gender} onChange={(e) => setGender(e.target.value as UserGender | "")}>
                  <option value="">Not specified</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </Select>
              )}
            </Field>
          </div>
        </FormSection>

        <FormSection
          eyebrow="Play style"
          title="How you play"
          description="This helps hosts put you in games that fit your level and schedule."
          className="border-t border-line/10"
        >
          <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <Field
              label="Level"
              hint={skill !== "all" ? skillDescriptions[skill] : undefined}
              error={err("skill_level")}
            >
              {(p) => (
                <Select {...p} value={skill} onChange={(e) => setSkill(e.target.value as SkillLevel)}>
                  {(Object.keys(skillDescriptions) as Array<keyof typeof skillDescriptions>).map((level) => (
                    <option key={level} value={level}>
                      {skillLabels[level]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>

            <Field label="About you (optional)" hint={`${bio.length}/280 characters`} error={err("bio")}>
              {(p) => (
                <Textarea
                  {...p}
                  maxLength={280}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="min-h-28"
                />
              )}
            </Field>
          </div>

          <fieldset className="mt-5">
            <legend className="text-sm font-semibold">You play</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {formats.map((format) => (
                <FormatChoice
                  key={format.value}
                  selected={playFormats.includes(format.value)}
                  onClick={() => setPlayFormats((current) => toggle(current, format.value))}
                  label={format.label}
                  note={format.note}
                  icon={format.value === "doubles" ? Users : UserRound}
                />
              ))}
            </div>
            {err("play_formats") && <p className="mt-2 text-sm text-signal-red">{err("play_formats")}</p>}
          </fieldset>

          <fieldset className="mt-5">
            <legend className="text-sm font-semibold">Preferred times</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {times.map((time) => (
                <TimeChip
                  key={time.value}
                  selected={preferredTimes.includes(time.value)}
                  onClick={() => setPreferredTimes((current) => toggle(current, time.value))}
                  icon={time.icon}
                >
                  {time.label}
                </TimeChip>
              ))}
            </div>
            {err("preferred_times") && (
              <p className="mt-2 text-sm text-signal-red">{err("preferred_times")}</p>
            )}
          </fieldset>
        </FormSection>

        <FormSection
          eyebrow="Privacy"
          title="Who can see your card"
          description="You choose where your profile and match history travel."
          className="border-t border-line/10"
        >
          <VisibilityPicker value={visibility} onChange={setVisibility} error={err("visibility")} />
        </FormSection>

        <div className="flex flex-col gap-3 border-t border-line/10 bg-court-deep/20 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <p className="max-w-prose text-xs leading-relaxed text-line-dim">
            Profile changes update your player card immediately. Location changes are checked before they
            affect rankings.
          </p>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={saving}
            disabled={!online}
            className="w-full shrink-0 sm:w-auto"
          >
            Save profile
          </Button>
        </div>
        {save.error && (
          <p role="alert" className="border-t border-signal-red/20 px-5 py-3 text-sm text-signal-red sm:px-6">
            {save.error.message}
          </p>
        )}
      </form>

      <div className="lg:col-start-1 lg:row-start-2">
        <LocationForm profile={profile} />
      </div>
    </div>
  );
}

function FormSection({
  eyebrow,
  title,
  description,
  children,
  className,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("p-5 sm:p-6", className)}>
      <p className="app-eyebrow">{eyebrow}</p>
      <h2 className="mt-2 text-xl font-extrabold tracking-[-0.025em]">{title}</h2>
      <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-line-dim">{description}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function ProfilePreview({
  name,
  avatar,
  avatarStyle,
  avatarFrame,
  skill,
  bio,
  formats: playFormats,
  times: preferredTimes,
  visibility,
  home,
  locationVerified,
  className,
}: {
  name: string;
  avatar: string | null;
  avatarStyle: AvatarStyle;
  avatarFrame: AvatarFrame;
  skill: SkillLevel;
  bio: string;
  formats: PlayFormat[];
  times: PlayTime[];
  visibility: Visibility;
  home: PlayerProfile["home"];
  locationVerified: boolean;
  className?: string;
}) {
  const meta = visibilityOptions.find((option) => option.value === visibility) ?? visibilityOptions[0]!;
  const VisibilityIcon = meta.icon;
  const hasPreferences = playFormats.length > 0 || preferredTimes.length > 0;
  const [avatarOpen, setAvatarOpen] = useState(false);
  const displayName = name || "Player";

  return (
    <aside aria-label="Profile preview" className={cn("app-panel overflow-hidden", className)}>
      <div className="relative overflow-hidden border-b border-line/10 p-5">
        <PreviewCourtGlow />
        <div className="relative z-10">
          <div className="flex items-center justify-between gap-3">
            <p className="app-eyebrow">
              <Eye className="size-3.5" aria-hidden />
              Live preview
            </p>
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-line/15 bg-court-deep/35 px-2.5 text-[0.62rem] font-bold tracking-[0.08em] text-line-dim uppercase">
              <VisibilityIcon className="size-3" aria-hidden />
              {meta.label}
            </span>
          </div>

          <div className="mt-5 flex items-center gap-4">
            <button
              type="button"
              onClick={() => setAvatarOpen(true)}
              className="shrink-0 cursor-zoom-in rounded-full transition-shadow hover:shadow-[0_0_0_3px_rgb(252_191_14/0.28)] focus-visible:ring-2 focus-visible:ring-ball/60 focus-visible:ring-offset-2 focus-visible:ring-offset-court-deep focus-visible:outline-none"
              aria-label={`View ${displayName}'s avatar`}
              title="View avatar"
            >
              <PlayerAvatar
                name={displayName}
                src={avatar}
                style={avatarStyle}
                frame={avatarFrame}
                size="lg"
              />
            </button>
            <div className="min-w-0">
              <p className="text-[0.6rem] font-bold tracking-[0.13em] text-line-dim uppercase">
                CourtFlex player
              </p>
              <h2 className="mt-1 truncate text-xl font-extrabold tracking-[-0.03em]">
                {name || "Your name"}
              </h2>
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                <span className="rounded-full bg-ball/10 px-2.5 py-1 font-semibold text-accent">
                  {skill === "all" ? "All levels" : skillLabels[skill]}
                </span>
                {home && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-court-raised/70 px-2.5 py-1 text-line-dim">
                    <MapPin className="size-3" aria-hidden />
                    {home.barangay.name}
                  </span>
                )}
              </div>
            </div>
          </div>

          <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-line-dim">
            {bio || "Add a short intro so players know what kind of games you're looking for."}
          </p>

          {hasPreferences ? (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {playFormats.map((format) => (
                <span
                  key={format}
                  className="rounded-full border border-line/12 bg-court-deep/25 px-2.5 py-1 text-xs font-semibold text-line-dim"
                >
                  {format === "doubles" ? "Doubles" : "Singles"}
                </span>
              ))}
              {preferredTimes.map((time) => (
                <span
                  key={time}
                  className="rounded-full border border-line/12 bg-court-deep/25 px-2.5 py-1 text-xs font-semibold text-line-dim"
                >
                  {timeLabels[time]}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-xs text-line-dim">Add your formats and preferred times.</p>
          )}
        </div>
      </div>

      <div className="p-5">
        <div className="flex items-start gap-2 text-xs leading-relaxed text-line-dim">
          <VisibilityIcon className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden />
          <p>{meta.description}</p>
        </div>
        <div className="mt-3 flex items-start gap-2 border-t border-line/8 pt-3 text-xs leading-relaxed text-line-dim">
          <ShieldCheck
            className={cn("mt-0.5 size-3.5 shrink-0", locationVerified ? "text-success" : "text-signal-amber")}
            aria-hidden
          />
          <p>
            {locationVerified
              ? "Your home location is verified for local rankings."
              : home
                ? "Your home location is waiting for verification."
                : "Add a home location to count toward local rankings."}
          </p>
        </div>
      </div>

      <AvatarPreview
        open={avatarOpen}
        onClose={() => setAvatarOpen(false)}
        name={displayName}
        src={avatar}
        label="Player profile"
        fallback={
          <PlayerAvatar
            name={displayName}
            src={null}
            style={avatarStyle}
            size="xl"
            className="size-full border-0"
          />
        }
      />
    </aside>
  );
}

function AvatarChoice({
  selected,
  onClick,
  label,
  name,
  style,
}: {
  selected: boolean;
  onClick: () => void;
  label: string;
  name: string;
  style: AvatarStyle;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "group relative flex min-w-0 items-center gap-2.5 rounded-2xl border p-2.5 text-left transition-colors",
        selected
          ? "border-ball/45 bg-ball/8"
          : "border-line/12 bg-court-deep/20 hover:border-line/30 hover:bg-court-raised/40",
      )}
    >
      <PlayerAvatar name={name} style={style} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{label}</span>
        <span className="block text-[0.65rem] text-line-dim">Default</span>
      </span>
      {selected && (
        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-ball text-ball-ink">
          <Check className="size-3" aria-hidden />
        </span>
      )}
    </button>
  );
}

function FormatChoice({
  selected,
  onClick,
  label,
  note,
  icon: Icon,
}: {
  selected: boolean;
  onClick: () => void;
  label: string;
  note: string;
  icon: LucideIcon;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "flex min-w-0 items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors",
        selected
          ? "border-ball/45 bg-ball/8"
          : "border-line/12 bg-court-deep/20 hover:border-line/30 hover:bg-court-raised/40",
      )}
    >
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-full border",
          selected
            ? "border-ball/35 bg-ball/12 text-accent"
            : "border-line/15 bg-court-raised/45 text-line-dim",
        )}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="mt-0.5 block text-xs text-line-dim">{note}</span>
      </span>
      {selected && <Check className="size-4 shrink-0 text-accent" aria-hidden />}
    </button>
  );
}

function TimeChip({
  selected,
  onClick,
  icon: Icon,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition-colors",
        selected
          ? "border-ball/45 bg-ball text-ball-ink"
          : "border-line/12 bg-court-deep/20 text-line-dim hover:border-line/30 hover:text-line",
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {children}
    </button>
  );
}

function VisibilityPicker({
  value,
  onChange,
  error,
}: {
  value: Visibility;
  onChange: (value: Visibility) => void;
  error?: string;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">Who can see your profile</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {visibilityOptions.map((option) => {
          const Icon = option.icon;
          const selected = value === option.value;
          return (
            <label
              key={option.value}
              className={cn(
                "relative cursor-pointer rounded-2xl border p-3.5 transition-colors",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
                selected
                  ? "border-ball/45 bg-ball/8"
                  : "border-line/12 bg-court-deep/20 hover:border-line/30 hover:bg-court-raised/40",
              )}
            >
              <input
                type="radio"
                name="profile-visibility"
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              <span className="flex items-start justify-between gap-2">
                <span
                  className={cn(
                    "grid size-8 place-items-center rounded-full border",
                    selected
                      ? "border-ball/35 bg-ball/12 text-accent"
                      : "border-line/15 bg-court-raised/45 text-line-dim",
                  )}
                >
                  <Icon className="size-3.5" aria-hidden />
                </span>
                {selected && <Check className="size-4 text-accent" aria-hidden />}
              </span>
              <span className="mt-3 block text-sm font-semibold">{option.label}</span>
              <span className="mt-1 block text-xs leading-relaxed text-line-dim">{option.description}</span>
            </label>
          );
        })}
      </div>
      {error && <p className="mt-2 text-sm text-signal-red">{error}</p>}
    </fieldset>
  );
}

function LocationForm({ profile }: { profile: PlayerProfile }) {
  const save = useSaveLocation();
  const toast = useToast();
  const online = useOnline();
  const [barangay, setBarangay] = useState<string | null>(profile.home?.barangay.id ?? null);
  const changed = barangay !== (profile.home?.barangay.id ?? null);
  const [geoCoords, setGeoCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoLocating, setGeoLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const reverseGeo = useReverseGeo(geoCoords?.lat ?? null, geoCoords?.lng ?? null);
  const status = profile.home ? (profile.location_verified ? "Verified" : "Needs review") : "Not set";

  return (
    <form
      noValidate
      className="app-panel overflow-hidden"
      onSubmit={(e) => {
        e.preventDefault();
        if (!online) return;
        if (barangay) {
          save.mutate(
            { barangay_id: barangay },
            { onSuccess: () => toast({ tone: "success", message: "Home location saved." }) },
          );
        }
      }}
    >
      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="app-eyebrow">
              <MapPinned className="size-3.5" aria-hidden />
              Rankings
            </p>
            <h2 className="mt-2 text-xl font-extrabold tracking-[-0.025em]">Home location</h2>
            <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-line-dim">
              Your barangay decides which local leaderboards your games count toward.
            </p>
          </div>
          <span
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold",
              profile.home && profile.location_verified
                ? "border-field/30 bg-field/8 text-success"
                : profile.home
                  ? "border-signal-amber/35 bg-signal-amber/10 text-signal-amber"
                  : "border-line/15 text-line-dim",
            )}
          >
            {profile.home && profile.location_verified ? (
              <BadgeCheck className="size-3.5" aria-hidden />
            ) : (
              <Info className="size-3.5" aria-hidden />
            )}
            {status}
          </span>
        </div>

        {profile.home && (
          <p className="mt-4 flex items-start gap-2 rounded-2xl border border-line/10 bg-court-deep/25 p-3 text-xs leading-relaxed text-line-dim">
            <MapPin className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden />
            <span>
              {profile.home.barangay.name}, {profile.home.city.name}, {profile.home.province.name}
            </span>
          </p>
        )}

        <p
          className={cn(
            "mt-3 text-sm leading-relaxed",
            profile.location_verified ? "text-line-dim" : "text-signal-amber",
          )}
        >
          {profile.location_verified
            ? "Verified. Your games count toward your barangay, city, province and country rankings."
            : "CourtFlex checks your home location before it counts for local rankings."}
          {changed && profile.location_verified ? " Changing it means it's checked again." : ""}
        </p>

        <div className="mt-5 rounded-2xl border border-line/10 bg-court-deep/25 p-4">
          <div className="mb-4 flex justify-end">
            <Button
              size="sm"
              onClick={() => {
                if (!("geolocation" in navigator)) return setGeoError("This browser can't share your location.");
                setGeoLocating(true);
                setGeoError(null);
                navigator.geolocation.getCurrentPosition(
                  (p) => {
                    setGeoLocating(false);
                    setGeoCoords({ lat: p.coords.latitude, lng: p.coords.longitude });
                  },
                  () => {
                    setGeoLocating(false);
                    setGeoError("Couldn't get your location. Choose manually below.");
                  },
                  { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
                );
              }}
              loading={geoLocating || reverseGeo.isFetching}
            >
              {!geoLocating && !reverseGeo.isFetching && <LocateFixed className="size-4" aria-hidden />}
              Use my location
            </Button>
          </div>
          {reverseGeo.isSuccess && reverseGeo.data && (
            <p className="mb-3 text-sm text-success">
              Matched to {reverseGeo.data.barangay.name}, {reverseGeo.data.city.name}. Adjust if needed.
            </p>
          )}
          {(geoError || reverseGeo.isError) && (
            <p className="mb-3 text-sm text-signal-red">
              {geoError ?? "Couldn't match a barangay. Choose manually."}
            </p>
          )}
          <LocationPicker
            initial={profile.home}
            value={barangay}
            onChange={setBarangay}
            error={save.error instanceof ApiError ? save.error.field("barangay_id") : undefined}
            externalChain={reverseGeo.data ?? undefined}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 border-t border-line/10 bg-court-deep/20 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <p className="max-w-prose text-xs leading-relaxed text-line-dim">
          Changing your barangay requires a fresh verification before it changes your ranking area.
        </p>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={save.isPending}
          disabled={!online || !barangay || !changed}
          className="w-full shrink-0 sm:w-auto"
        >
          Save location
        </Button>
      </div>
      {save.error && (
        <p role="alert" className="border-t border-signal-red/20 px-5 py-3 text-sm text-signal-red sm:px-6">
          {save.error.message}
        </p>
      )}
    </form>
  );
}

function PreviewCourtGlow() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 60 30"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 size-full text-line/[0.045]"
    >
      <rect x="1" y="1" width="58" height="28" fill="none" stroke="currentColor" strokeWidth="1" />
      <line x1="19" y1="1" x2="19" y2="29" stroke="currentColor" strokeWidth="1" />
      <line x1="41" y1="1" x2="41" y2="29" stroke="currentColor" strokeWidth="1" />
      <line x1="1" y1="15" x2="19" y2="15" stroke="currentColor" strokeWidth="1" />
      <line x1="41" y1="15" x2="59" y2="15" stroke="currentColor" strokeWidth="1" />
      <line x1="30" y1="0" x2="30" y2="30" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function ProfileSkeleton() {
  return (
    <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Skeleton className="h-[34rem] rounded-[20px] lg:col-start-2 lg:row-span-2 lg:row-start-1" />
      <Skeleton className="h-[42rem] rounded-[20px] lg:col-start-1 lg:row-start-1" />
      <Skeleton className="h-72 rounded-[20px] lg:col-start-1 lg:row-start-2" />
    </div>
  );
}
