import { useEffect, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router";
import {
  api,
  isRecordId,
  pageAddress,
  recordIdFor,
  subscribePageAddresses,
  type PageSection,
} from "@courtflex/api";

/** Where the server answers for one record, by its number or its name. */
const LOOKUP: Record<PageSection, (key: string) => string> = {
  sessions: (key) => `/open-play/${key}`,
  courts: (key) => `/courts/${key}`,
  bookings: (key) => `/bookings/${key}`,
  matches: (key) => `/matches/${key}`,
  players: (key) => `/players/${key}/stats`,
  feed: (key) => `/feed/${key}`,
};

/**
 * The number of the record this page's address names, or undefined while it is looked up.
 *
 * Give the result to the page's own query. When the record can't be found, the name itself
 * comes back, so that query fails and the page shows its usual message. An old address with
 * a number changes to the name once the server has told it.
 */
export function usePageRecord(
  section: PageSection,
  key: string | undefined,
  token?: string | null,
): string | undefined {
  const known = useSyncExternalStore(subscribePageAddresses, () =>
    key === undefined || key === "me" ? key : recordIdFor(section, key),
  );
  const name = useSyncExternalStore(subscribePageAddresses, () =>
    key === undefined ? undefined : pageAddress(section, key),
  );

  // The answer's name and number are remembered by `api`, which updates `known`.
  const lookup = useQuery({
    queryKey: ["page-address", section, key, token ?? null],
    queryFn: async () => {
      await api(LOOKUP[section](encodeURIComponent(key ?? "")), { query: { token: token ?? undefined } });
      return true;
    },
    enabled: key !== undefined && known === undefined,
    staleTime: Infinity,
  });

  const navigate = useNavigate();
  const { pathname, search, hash, state } = useLocation();
  useEffect(() => {
    if (key === undefined || name === undefined || name === key || !isRecordId(key)) return;
    const parts = pathname.split("/");
    const at = parts.findIndex(
      (part, i) =>
        part === key &&
        (parts[i - 1] === section || (section === "sessions" && parts[i - 1] === "open-play")),
    );
    if (at < 0) return;
    parts[at] = name;
    void navigate({ pathname: parts.join("/"), search, hash }, { replace: true, state });
  }, [key, name, section, pathname, search, hash, state, navigate]);

  return known ?? (lookup.isPending ? undefined : key);
}
