import { MapPin } from "lucide-react";
import type { OpenPlaySession } from "@courtflex/api";
import { cn } from "@courtflex/ui";

/** The address, map link and host's directions for an event at a place that isn't on CourtFlex. */
export function EventPlaceDetails({
  venue,
  className,
}: {
  venue: Omit<OpenPlaySession["venue"], "slug">;
  className?: string;
}) {
  if (!venue.external) return null;
  const address = [venue.address, venue.barangay, venue.city, venue.province].filter(Boolean).join(", ");
  const map =
    venue.map_url ??
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venue.name}, ${address}`)}`;

  return (
    <section
      aria-label="Where to go"
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-line/12 bg-court-deep/20 p-4 text-sm",
        className,
      )}
    >
      <MapPin className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
      <div className="min-w-0">
        <p className="font-semibold">{venue.name}</p>
        <p className="mt-0.5 break-words text-line-dim">{address}</p>
        {venue.instructions && <p className="mt-1.5 whitespace-pre-line">{venue.instructions}</p>}
        <a
          href={map}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex min-h-9 items-center font-semibold text-accent underline underline-offset-4"
        >
          View on map
        </a>
      </div>
    </section>
  );
}
