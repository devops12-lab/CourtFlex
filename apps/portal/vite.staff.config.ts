import { portalConfig } from "./vite.config";

/** The staff mount of the portal: the same app at `/staff`, for non-owner memberships. */
export default portalConfig({ base: "/staff/", port: 5176 });
