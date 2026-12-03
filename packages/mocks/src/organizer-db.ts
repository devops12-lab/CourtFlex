// Organizer sign-ups: applications wait for a Super Admin decision, and the
// account cannot sign in until it is approved.
import type { OrganizerApplication } from "@courtflex/api";

const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

/** Newest last, like the other mock stores. */
export const organizerApplications: OrganizerApplication[] = [
  {
    id: "oa-1",
    reference: "ORG-000001",
    status: "pending",
    community_name: "Mauban Weekend Rally",
    community_type: "group",
    city: "Mauban",
    province: "Quezon",
    about:
      "A weekend pickleball crew of about 40 players. We play every Saturday morning and want a home for sign-ups, dues and results.",
    experience: "Ran casual leagues on Facebook groups for two years.",
    social_link: "@maubanweekendrally",
    submitted_at: hoursAgo(7),
    reviewed_at: null,
    review_note: null,
    reviewed_by: null,
    applicant: {
      id: "u-201",
      name: "Liza Fernandez",
      email: "liza.fernandez@example.test",
      phone: "09171234567",
      avatar_url: null,
      account_status: "pending",
    },
  },
  {
    id: "oa-2",
    reference: "ORG-000002",
    status: "pending",
    community_name: "Lucena Smash Academy",
    community_type: "academy",
    city: "Lucena",
    province: "Quezon",
    about:
      "Coaching academy with three groups from beginners to competitive juniors. Looking for a proper schedule and tournament tools.",
    experience: "Certified coach; runs weekly skills clinics.",
    social_link: null,
    submitted_at: hoursAgo(31),
    reviewed_at: null,
    review_note: null,
    reviewed_by: null,
    applicant: {
      id: "u-202",
      name: "Marco de Guzman",
      email: "marco.deguzman@example.test",
      phone: "09182234567",
      avatar_url: null,
      account_status: "pending",
    },
  },
  {
    id: "oa-3",
    reference: "ORG-000003",
    status: "approved",
    community_name: "Tayabas Pickleball Club",
    community_type: "club",
    city: "Tayabas",
    province: "Quezon",
    about:
      "The city's oldest pickleball club. We host open play every evening and a monthly ladder.",
    experience: "Five years running sessions at the city sports complex.",
    social_link: "facebook.com/tayabaspickleball",
    submitted_at: hoursAgo(120),
    reviewed_at: hoursAgo(96),
    review_note: null,
    reviewed_by: "Platform Admin",
    applicant: {
      id: "u-203",
      name: "Grace Lim",
      email: "grace.lim@example.test",
      phone: "09193345678",
      avatar_url: null,
      account_status: "active",
    },
  },
];

const emailOf = (application: OrganizerApplication) =>
  application.applicant.email?.trim().toLowerCase() ?? "";

/** The latest application an email sent, if any. */
export function organizerApplicationForEmail(email: string): OrganizerApplication | undefined {
  const needle = email.trim().toLowerCase();
  return [...organizerApplications].reverse().find((a) => emailOf(a) === needle);
}

/** Approved organizers open the organizer app, the same as a club_manager account. */
export function isApprovedOrganizer(email: string): boolean {
  return organizerApplicationForEmail(email)?.status === "approved";
}

/** How many applications are waiting: the menu badge and the dashboard chip. */
export function pendingOrganizerCount(): number {
  return organizerApplications.filter((a) => a.status === "pending").length;
}
