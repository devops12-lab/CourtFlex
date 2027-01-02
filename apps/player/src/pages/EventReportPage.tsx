import { useParams, useSearchParams } from "react-router";
import type { EventType } from "@courtflex/api";
import { useEventReport, pagePath } from "@courtflex/api";
import { PageHeader } from "@courtflex/ui";
import { EventReportPanel, ShareLinkButton, useSeo, usePageRecord } from "@courtflex/features";
import { PageBack } from "../components/PageBack";

/** The final report of a session or a tournament, for anyone who can open the event. */
export function EventReportPage({ type }: { type: EventType }) {
  const params = useParams();
  const token = useSearchParams()[0].get("token");
  const sessionId = usePageRecord("sessions", params.sessionId, token);
  const id = (type === "tournament" ? params.slug : sessionId) ?? "";
  const eventPath = type === "tournament" ? `/tournaments/${id}` : pagePath("sessions", id);
  const query = token ? `?token=${encodeURIComponent(token)}` : "";
  const report = useEventReport(type, id, token);
  const name = report.data?.name;
  useSeo({
    title: name ? `${name} — Final report` : "Final report",
    description: "Final standings, every result and player statistics.",
    canonicalPath: `${eventPath}/report`,
    // Until the event ends there's nothing here for a search engine to show.
    noIndex: !report.data,
  });

  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageBack to={`${eventPath}${query}`}>{name ?? "Back to the event"}</PageBack>
      <PageHeader
        eyebrow="Final report"
        title={name ?? "Final report"}
        actions={
          report.data ? (
            <ShareLinkButton title={name ?? ""} path={`${eventPath}/report${query}`} />
          ) : undefined
        }
      />
      <div className="mt-6">
        <EventReportPanel type={type} eventId={id} token={token} />
      </div>
    </div>
  );
}
