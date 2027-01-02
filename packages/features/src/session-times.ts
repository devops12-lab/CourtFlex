import type { JoinRules } from "@courtflex/api";
import { todayIn } from "@courtflex/api";

// The dates, times and usual settings of the session form.

export const TZ = "Asia/Manila";

/** A half-hour a session can start or end on, kept as minutes past midnight of the chosen day. */
export interface TimeSlot {
  value: string;
  label: string;
  minutes: number;
}

export const clockValue = (minutes: number) => {
  const h = Math.floor(minutes / 60) % 24;
  const m = Math.round(minutes % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

export const clockLabel = (value: string) => {
  const [h = 0, m = 0] = value.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

export const makeSlot = (minutes: number): TimeSlot => {
  const value = clockValue(minutes);
  return { value, label: clockLabel(value), minutes };
};

/** Full 24-hour day in 30-minute steps (12:00 AM through 12:00 AM next day). */
export const allDaySlots: TimeSlot[] = Array.from({ length: 49 }, (_, i) => makeSlot(i * 30));

export const localDate = (iso: string) => todayIn(TZ, new Date(iso));

export const minutesOf = (iso: string) =>
  Math.round((Date.parse(iso) - Date.parse(`${localDate(iso)}T00:00:00+08:00`)) / 60_000);

export const durationText = (minutes: number) => {
  if (minutes <= 0) return "—";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} hr${h === 1 ? "" : "s"}` : `${h} hr ${m} min`;
};

export const defaultJoinRules: JoinRules = {
  approval: "automatic",
  waitlist: "automatic",
  offer_minutes: 60,
  guests_per_player: 0,
  payment_hours: null,
  levels_only: false,
};
