/**
 * Audio utilities for "Call Players" actions.
 * - playCallChime(): a short Web Audio chime (attention-getter before speech)
 * - announceCall(): speaks the player names and court using SpeechSynthesis
 */

// ── Chime (Web Audio API) ──────────────────────────────────

let audioCtx: AudioContext | null = null;

function unlock() {
  try {
    audioCtx ??= new AudioContext();
    if (audioCtx.state === "suspended") void audioCtx.resume();
  } catch {
    // No audio on this device or blocked.
  }
}

export function playCallChime() {
  try {
    unlock();
    const ctx = audioCtx;
    if (!ctx || ctx.state !== "running") return;

    const t = ctx.currentTime + 0.02;

    // Three ascending notes: C6, E6, G6 — a bright major triad.
    [1046.5, 1318.5, 1568].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = t + i * 0.12;

      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.08, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.4);

      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.42);
    });
  } catch {
    // Playback is a nicety; never let it break the UI.
  }
}

// ── Speech (SpeechSynthesis API) ───────────────────────────

/**
 * Announce a "call players" message using text-to-speech.
 *
 * kind "court": "Please proceed to [court]. [Team A names] and [Team B names]."
 * kind "upcoming": "Please ready for the upcoming match. Proceed to [court]. [Team A names] and [Team B names]."
 *
 * Plays the chime first, then speaks after a short delay.
 */

/**
 * Speak the call message only, without the chime.
 *
 * Use it when the court is known after the server answers the call.
 */
export function speakCall(
  courtName: string,
  teamA: string[],
  teamB: string[],
  kind: "court" | "upcoming" = "court",
) {
  if (typeof speechSynthesis === "undefined") return;

  try {
    const teamAText = teamA.join(" and ");
    const teamBText = teamB.join(" and ");
    // The court can be unknown when every court is still busy, so name the
    // court we have or point the players at the next one. The call is spoken
    // either way.
    const hasCourt = courtName.trim() !== "" && courtName !== "the court";
    const courtLabel = hasCourt ? courtName : "the next available court";
    const message =
      kind === "upcoming"
        ? `Please ready for the upcoming match. Proceed to ${courtLabel}. ${teamAText}, and ${teamBText}.`
        : `Please proceed to ${courtLabel}. ${teamAText}, and ${teamBText}.`;

    // Cancel any ongoing speech to avoid overlap
    speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(message);
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.volume = 1;

    // Small delay so the chime finishes before speech starts
    pendingSpeech = setTimeout(() => {
      pendingSpeech = null;
      speechSynthesis.speak(utterance);
    }, 600);
  } catch {
    // Speech is a nicety; the chime already played.
  }
}
let pendingSpeech: ReturnType<typeof setTimeout> | null = null;

// ── Calls that wait for a court ──────────────────────���─────

// Kept in sessionStorage so a page reload does not lose the announcement.
const QUEUED_CALL_KEY = "courtflex:queued-calls";

function readQueuedCalls(): string[] {
  try {
    const raw = sessionStorage.getItem(QUEUED_CALL_KEY);
    const parsed: unknown = raw === null ? [] : JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function writeQueuedCalls(ids: string[]) {
  try {
    sessionStorage.setItem(QUEUED_CALL_KEY, JSON.stringify(ids));
  } catch {
    // Storage can be blocked; the call still works, only the voice is lost.
  }
}

/**
 * Remember a match the organizer called while every court was busy.
 *
 * The voice announces it when the match moves onto a court.
 */
export function rememberQueuedCall(matchId: string) {
  const ids = readQueuedCalls();
  if (ids.includes(matchId)) return;
  writeQueuedCalls([...ids, matchId]);
}

/** Drop the match once it has been announced. */
export function forgetQueuedCall(matchId: string) {
  writeQueuedCalls(readQueuedCalls().filter((id) => id !== matchId));
}

/** The matches that are still waiting for a court and a voice call. */
export function queuedCallIds(): string[] {
  return readQueuedCalls();
}

/**
 * Stop a call that is about to be spoken or is speaking.
 *
 * Use it when the server refuses the call, so the voice does not announce a
 * match that is not actually called.
 */
export function cancelAnnouncement() {
  if (pendingSpeech !== null) {
    clearTimeout(pendingSpeech);
    pendingSpeech = null;
  }

  if (typeof speechSynthesis !== "undefined") {
    try {
      speechSynthesis.cancel();
    } catch {
      // Speech is optional, so a failure here is harmless.
    }
  }
}

export function announceCall(
  courtName: string,
  teamA: string[],
  teamB: string[],
  kind: "court" | "upcoming" = "court",
) {
  playCallChime();
  speakCall(courtName, teamA, teamB, kind);
}
