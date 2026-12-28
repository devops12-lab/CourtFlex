/** A moment as a datetime-local value in `timeZone`. */
export function toLocalInput(iso: string, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(iso))
      .map((part) => [part.type, part.value]),
  );

  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/** How far ahead of UTC `timeZone` is at that moment, in milliseconds. */
function zoneOffset(timeZone: string, at: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(at)
      .map((part) => [part.type, part.value]),
  );
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );

  return asUtc - at.getTime();
}

/** A datetime-local value in `timeZone`, as ISO. */
export function fromLocal(value: string, timeZone: string) {
  if (!value) return "";
  const wall = Date.parse(`${value}:00Z`);

  return new Date(wall - zoneOffset(timeZone, new Date(wall))).toISOString();
}

/** A datetime-local value `days` from now, at `hour` o'clock in `timeZone`. */
export function localIn(days: number, hour: number, timeZone: string) {
  const day = toLocalInput(new Date(Date.now() + days * 86_400_000).toISOString(), timeZone).slice(0, 10);

  return `${day}T${String(hour).padStart(2, "0")}:00`;
}

/** "Asia/Manila" is "Manila". */
export const zoneLabel = (timeZone: string) => timeZone.split("/").pop()?.replace(/_/g, " ") ?? timeZone;
