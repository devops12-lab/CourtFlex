/** Each app fetches only its own words. */
export const loadPlayerGuides = () => import("./pages/player").then((m) => m.player);
export const loadOrganizerGuides = () => import("./pages/organizer").then((m) => m.organizer);
export const loadVenueGuides = () => import("./pages/venue").then((m) => m.venue);
export const loadAdminGuides = () => import("./pages/admin").then((m) => m.admin);
