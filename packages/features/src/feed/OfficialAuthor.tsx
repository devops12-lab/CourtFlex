import { BadgeCheck } from "lucide-react";
import officialIcon from "./assets/courtflex-official.png";

/**
 * CourtFlex posts, comments and replies show the app icon, never the Admin
 * behind them. The icon ships with the app, so it shows offline too.
 */
export { officialIcon };

/** Whether a feed author is CourtFlex itself. */
export function isOfficialAuthor(author: { type?: string; is_official?: boolean }): boolean {
  return author.type === "platform" || author.is_official === true;
}

/** The check mark after "CourtFlex Official". */
export function OfficialBadge() {
  return (
    <span className="ml-1 inline-flex translate-y-0.5 text-accent" title="Official CourtFlex account">
      <BadgeCheck className="size-4" aria-hidden />
      <span className="sr-only">, official CourtFlex account</span>
    </span>
  );
}
