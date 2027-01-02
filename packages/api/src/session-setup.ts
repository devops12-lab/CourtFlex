import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "./client";
import { useCreateSession, useOpMutation, useSessionLifecycle, useUpdateSession } from "./open-play-hooks";
import { sessionDetailSchema, sessionSchema } from "./open-play-schemas";
import type {
  MatchmakingFormat,
  OpenPlaySession,
  PlayMode,
  SessionDetail,
  SessionInput,
  TeamMode,
} from "./open-play-types";
import type { ISODateTime, UUID } from "./types";

/** How a session is played, as the host picks it. */
export type SessionFormat = "rotating" | "fixed" | "winners" | "singles" | "queue" | "casual" | "playoffs";

export interface FormatSettings {
  play_mode: PlayMode;
  team_mode: TeamMode;
  match_format: MatchmakingFormat;
  playoffs: boolean;
}

/** What each format sets. The host can still change the details afterwards. */
export const formatSettings: Record<SessionFormat, FormatSettings> = {
  rotating: { play_mode: "doubles", team_mode: "ad_hoc", match_format: "round_robin", playoffs: false },
  fixed: { play_mode: "doubles", team_mode: "fixed_partners", match_format: "round_robin", playoffs: false },
  winners: { play_mode: "doubles", team_mode: "ad_hoc", match_format: "winners_stay", playoffs: false },
  singles: { play_mode: "singles", team_mode: "ad_hoc", match_format: "round_robin", playoffs: false },
  queue: { play_mode: "doubles", team_mode: "ad_hoc", match_format: "fair_queue", playoffs: false },
  casual: { play_mode: "doubles", team_mode: "ad_hoc", match_format: "fifo", playoffs: false },
  playoffs: { play_mode: "doubles", team_mode: "ad_hoc", match_format: "fair_queue", playoffs: true },
};

/** The format that describes these settings best, including ones saved before formats existed. */
export function sessionFormat(s: FormatSettings): SessionFormat {
  if (s.playoffs) return "playoffs";
  if (s.play_mode === "doubles" && s.team_mode === "fixed_partners") return "fixed";
  if (s.match_format === "round_robin") return s.play_mode === "singles" ? "singles" : "rotating";
  if (s.play_mode === "doubles" && s.match_format === "winners_stay") return "winners";
  return s.match_format === "fifo" ? "casual" : "queue";
}

const WEEK = 7 * 24 * 3_600_000;

/** The dates after the first one. Weeks keep the same clock time: Manila has no daylight saving. */
export function repeatDates(startsAt: ISODateTime, everyWeeks: number, total: number): ISODateTime[] {
  return Array.from({ length: Math.max(0, total - 1) }, (_, i) =>
    new Date(Date.parse(startsAt) + (i + 1) * everyWeeks * WEEK).toISOString(),
  );
}

const dateProblem = z.object({ starts_at: z.string(), problem: z.string() });
const copies = z.object({ created: z.array(sessionSchema), failed: z.array(dateProblem) });

export type DateProblem = z.infer<typeof dateProblem>;
export type SessionCopies = { created: OpenPlaySession[]; failed: DateProblem[] };

export interface CopyInput {
  id: UUID;
  dates: ISODateTime[];
  status: "draft" | "published";
  /** The dates belong together, such as every Friday. */
  repeats: boolean;
}

/** Creates the session again on other dates. Each copy starts without players or payments. */
export function useCopySession() {
  return useOpMutation(({ id, ...body }: CopyInput): Promise<SessionCopies> =>
    api(`/open-play/${id}/copies`, { method: "POST", body, schema: copies }),
  );
}

/** Which of these dates the session's courts are free on. Nothing is saved. */
export function useCheckCopyDates(id: UUID) {
  return useMutation({
    mutationFn: (dates: ISODateTime[]) =>
      api(`/open-play/${id}/copies/check`, {
        method: "POST",
        body: { dates },
        schema: z.array(z.object({ starts_at: z.string(), problem: z.string().nullable() })),
      }),
  });
}

/** Saves a cover photo, or removes it when the file is null. */
export function useSessionCover() {
  return useOpMutation(({ id, file }: { id: UUID; file: File | null }) => {
    const form = new FormData();
    if (file) form.append("image", file);
    return api<SessionDetail>(`/open-play/${id}/cover`, {
      method: file ? "POST" : "DELETE",
      ...(file ? { body: form } : {}),
      schema: sessionDetailSchema,
    });
  });
}

export function useAddCoHost(id: UUID) {
  return useOpMutation((userId: UUID) =>
    api<SessionDetail>(`/open-play/${id}/co-hosts`, {
      method: "POST",
      body: { user_id: Number(userId) },
      schema: sessionDetailSchema,
    }),
  );
}

export function useRemoveCoHost(id: UUID) {
  return useOpMutation((userId: UUID) =>
    api(`/open-play/${id}/co-hosts/${userId}`, {
      method: "DELETE",
      schema: z.object({ removed: z.boolean() }),
    }),
  );
}

export interface SaveSessionInput {
  input: SessionInput;
  /** A new photo, null to take the photo off, or undefined to leave it. */
  cover?: File | null;
  /** Publish a draft after saving it. */
  publish?: boolean;
  /** More dates for a new session. */
  dates?: ISODateTime[];
}

export interface SavedSession {
  session: OpenPlaySession;
  /** What didn't save. The session itself did. */
  problems: string[];
  created: number;
  failed: DateProblem[];
}

const why = (e: unknown) => (e instanceof Error ? e.message : "Try again.");

/**
 * Saves the session, then its photo and other dates. Once the session exists, a later
 * step that fails is reported instead of thrown, so trying again can't create it twice.
 */
export function useSaveSession(existing?: SessionDetail) {
  const create = useCreateSession();
  const update = useUpdateSession(existing?.id ?? "");
  const lifecycle = useSessionLifecycle(existing?.id ?? "");
  const saveCover = useSessionCover();
  const copy = useCopySession();

  return useMutation({
    mutationFn: async ({ input, cover, publish, dates = [] }: SaveSessionInput): Promise<SavedSession> => {
      const session = existing ? await update.mutateAsync(input) : await create.mutateAsync(input);
      const result: SavedSession = { session, problems: [], created: 0, failed: [] };

      if (cover !== undefined) {
        try {
          await saveCover.mutateAsync({ id: session.id, file: cover });
        } catch (e) {
          result.problems.push(`The cover photo wasn't saved. ${why(e)}`);
        }
      }

      if (existing && publish) await lifecycle.mutateAsync("publish");

      if (dates.length > 0) {
        try {
          const made = await copy.mutateAsync({
            id: session.id,
            dates,
            status: input.status ?? "published",
            repeats: true,
          });
          result.created = made.created.length;
          result.failed = made.failed;
        } catch (e) {
          result.problems.push(`The other dates weren't created. ${why(e)}`);
        }
      }

      return result;
    },
  });
}
