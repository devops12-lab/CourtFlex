import { Link } from "react-router";
import { useLogout, useMe } from "@courtflex/api";
import { ArrowRight, Building2 } from "lucide-react";
import { Button, EmptyState, PageHeader, ThemeToggle, Wordmark } from "@courtflex/ui";
import { roleLabels } from "../../app/club-context";
import { PortalEyebrow } from "../../shared/PageChrome";

export function ClubPickerPage() {
  const me = useMe();
  const logout = useLogout();
  const memberships = me.data?.memberships ?? [];

  return (
    <div className="app-shell page-enter mx-auto flex min-h-dvh w-full max-w-4xl flex-col px-5 py-8 sm:px-8 sm:py-14">
      <header className="flex items-center justify-between">
        <Wordmark />
        <div className="flex items-center gap-2">
          <ThemeToggle variant="icon" />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => logout.mutate(undefined, { onSettled: () => location.assign("/login") })}
          >
            Sign out
          </Button>
        </div>
      </header>

      <main className="mt-12 sm:mt-16">
        <PageHeader
          eyebrow={<PortalEyebrow icon={Building2}>Your workspace</PortalEyebrow>}
          title="Choose a venue"
          description="Each venue has its own courts, staff and subscription. You can switch any time from the top bar."
        />

        {memberships.length === 0 ? (
          <div className="mt-8 sm:mt-10">
            <EmptyState
              title="You're not on any venue's staff yet"
              body={
                me.data?.global_roles.includes("super_admin")
                  ? "You're the Super Admin. Open any venue from the admin portal to manage it."
                  : "Ask the venue owner to invite you with this email address, or register a new venue."
              }
              action={
                me.data?.global_roles.includes("super_admin") ? (
                  <a href="/admin/venues" className="font-semibold text-accent underline underline-offset-4">
                    Open the admin portal
                  </a>
                ) : undefined
              }
            />
          </div>
        ) : (
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {memberships.map((m) => (
              <li key={m.club_id}>
                <Link
                  to={`/v/${m.club_slug}`}
                  className="app-card app-card-hover group flex h-full items-center gap-4 p-4 sm:p-5"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-field/25 bg-field/10 text-success">
                    <Building2 className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold tracking-[-0.01em] group-hover:text-accent">
                      {m.club_name}
                    </span>
                    <span className="mt-1 inline-flex rounded-full border border-line/10 bg-court-raised/40 px-2 py-0.5 text-xs text-line-dim">
                      {roleLabels[m.role_key]}
                    </span>
                  </span>
                  <ArrowRight
                    className="size-4 shrink-0 text-line-dim transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
