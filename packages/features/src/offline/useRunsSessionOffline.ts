import { useEffect, useState } from "react";
import { canCheckInOffline, canRunSessionOffline, subscribePreparedEvents } from "@courtflex/api";
import { useOnline } from "@courtflex/ui";

/**
 * Whether this device runs the session offline (it took the hold when the session was
 * prepared). Offline, only that device can change the queue, matches and courts.
 */
export function useRunsSessionOffline(sessionId: string): boolean {
  const online = useOnline();
  const [runs, setRuns] = useState(false);
  useEffect(() => {
    let active = true;
    const check = () => void canRunSessionOffline(sessionId).then((value) => active && setRuns(value));
    check();
    const stop = subscribePreparedEvents(check);
    return () => {
      active = false;
      stop();
    };
  }, [sessionId, online]);
  return runs;
}

/**
 * Whether this device can check players in offline: the device running the session, or any
 * device the session was prepared on (the front desk, for example).
 */
export function useCanCheckInOffline(sessionId: string): boolean {
  const online = useOnline();
  const [can, setCan] = useState(false);
  useEffect(() => {
    let active = true;
    const check = () => void canCheckInOffline(sessionId).then((value) => active && setCan(value));
    check();
    const stop = subscribePreparedEvents(check);
    return () => {
      active = false;
      stop();
    };
  }, [sessionId, online]);
  return can;
}
