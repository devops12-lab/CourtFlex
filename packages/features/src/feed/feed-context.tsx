import { createContext, useContext, type ReactNode } from "react";
import { Link } from "react-router";

export interface FeedPlace {
  /** Where the feed lives in this app, such as "/feed" or "/organizer/feed". */
  basePath: string;
  /** In the venue portal, courts and events belong to another app and need a full page load. */
  isSeparateApp?: boolean;
  /** Someone signed in with an account that may write. */
  isSignedIn: boolean;
  /** Player profiles open only for people who use the player app. */
  canOpenProfiles: boolean;
}

const FeedPlaceContext = createContext<FeedPlace>({
  basePath: "/feed",
  isSignedIn: false,
  canOpenProfiles: false,
});

export const FeedPlaceProvider = FeedPlaceContext.Provider;
export const useFeedPlace = () => useContext(FeedPlaceContext);

/** A link to a page of the player app, such as a court or a tournament. */
export function SiteLink({
  to,
  className,
  children,
  "aria-label": ariaLabel,
}: {
  to: string;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
}) {
  const { isSeparateApp } = useFeedPlace();
  return isSeparateApp ? (
    <a href={to} className={className} aria-label={ariaLabel}>
      {children}
    </a>
  ) : (
    <Link to={to} className={className} aria-label={ariaLabel}>
      {children}
    </Link>
  );
}
