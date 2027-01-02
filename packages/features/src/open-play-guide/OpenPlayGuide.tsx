import { useMemo, useState } from "react";
import { GuideLauncher } from "../guide/GuideLauncher";
import { GuideTour } from "../guide/GuideTour";
import { GuideVideo, WatchButton } from "../guide/GuideVideo";
import { type GuidePage, type OpenPlayRole, guideSteps, guideVideos } from "./guide-steps";

/**
 * The Open Play guide: a question on the first visit, a button that is always there, the film
 * for this role, and a walk past the real fields of this page.
 */
export function OpenPlayGuide({ page, role }: { page: GuidePage; role: OpenPlayRole }) {
  const [watching, setWatching] = useState(false);
  const steps = useMemo(() => guideSteps(page, role), [page, role]);
  return (
    <>
      <GuideLauncher
        storageKey="courtflex-open-play-guide"
        role={role}
        title="How Open Play works"
        about="It explains this page step by step. You can keep using the page while you read."
        extra={(answer) => (
          <WatchButton
            onClick={() => {
              answer();
              setWatching(true);
            }}
          />
        )}
        tour={(close) => (
          <GuideTour steps={steps} note={page === "form" ? "in this step" : undefined} onClose={close} />
        )}
      />
      <GuideVideo video={guideVideos[role]} open={watching} onClose={() => setWatching(false)} />
    </>
  );
}
