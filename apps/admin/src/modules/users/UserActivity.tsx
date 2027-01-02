import { useState } from "react";
import { Link } from "react-router";
import type { UserActivity } from "@courtflex/api";
import { ApiError, formatDateShort, useVerifyUserEmail } from "@courtflex/api";
import { Button, Field, SectionHeader, Sheet, Textarea, useToast } from "@courtflex/ui";
import { SubscriptionLine } from "./UserDirectory";
import { ago, TZ } from "../../shared/time";

const when = (iso: string | null | undefined) => (iso ? formatDateShort(iso, TZ) : "—");
const rankingLabels = { unranked: "Unranked", provisional: "Provisional", ranked: "Ranked" } as const;
const staffRoleLabels: Record<string, string> = {
  manager: "Manager",
  frontdesk: "Front desk",
  scorer: "Umpire / Scorer",
};
const card = "app-card p-4 sm:p-5";
const table = "w-full text-left text-sm";
const th = "py-2 pr-3 text-xs font-semibold text-line-dim";
const td = "py-2 pr-3 align-top";

/** A short list with a heading, or a sentence saying it's empty. */
function Block({
  title,
  empty,
  children,
  count,
}: {
  title: string;
  empty: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section className={card} aria-label={title}>
      <SectionHeader title={title} />
      {count === 0 ? (
        <p className="mt-2 text-sm text-line-dim">{empty}</p>
      ) : (
        <div className="mt-3 overflow-x-auto">{children}</div>
      )}
    </section>
  );
}

/** What the account played, booked, runs and pays for. */
export function AccountActivity({ activity }: { activity: UserActivity }) {
  const { player, organizer } = activity;
  return (
    <div className="flex flex-col gap-6">
      <section className={card} aria-label="Account activity">
        <SectionHeader title="Account activity" />
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-line-dim">Joined</dt>
            <dd className="font-semibold">{when(activity.registered_at)}</dd>
          </div>
          <div>
            <dt className="text-xs text-line-dim">Email confirmed</dt>
            <dd className="font-semibold">
              {activity.email_verified_at ? when(activity.email_verified_at) : "Not yet"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-line-dim">Last active</dt>
            <dd className="font-semibold">
              {activity.last_active_at ? ago(activity.last_active_at) : "Not since tracking began"}
            </dd>
          </div>
        </dl>
      </section>

      {player && (
        <>
          <section className={card} aria-label="Ranking">
            <SectionHeader title="Ranking" />
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
              {(["singles", "doubles"] as const).map((type) => {
                const r = player.ratings[type];
                return (
                  <div key={type}>
                    <dt className="text-xs text-line-dim capitalize">{type}</dt>
                    <dd className="font-semibold tabular-nums">
                      {r.rating} · {rankingLabels[r.status]}
                    </dd>
                    <dd className="text-xs text-line-dim">
                      {r.matches} rated · {r.wins} won, {r.losses} lost
                    </dd>
                  </div>
                );
              })}
              <div>
                <dt className="text-xs text-line-dim">All matches</dt>
                <dd className="font-semibold tabular-nums">{player.record.played}</dd>
                <dd className="text-xs text-line-dim">
                  {player.record.wins} won, {player.record.losses} lost
                </dd>
              </div>
            </dl>
          </section>

          <Block title="Rating history" empty="No rated matches yet." count={player.rating_history.length}>
            <table className={table}>
              <thead>
                <tr>
                  <th className={th}>Date</th>
                  <th className={th}>Format</th>
                  <th className={th}>Result</th>
                  <th className={th}>Change</th>
                  <th className={th}>Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/10">
                {player.rating_history.map((row, index) => (
                  <tr key={`${row.match_id}-${index}`}>
                    <td className={td}>{when(row.at)}</td>
                    <td className={`${td} capitalize`}>{row.type}</td>
                    <td className={td}>
                      {row.result === "win" ? "Win" : row.result === "loss" ? "Loss" : "—"}
                      {row.kind === "reversal" && (
                        <span className="block text-xs text-line-dim">Undone ({row.reason})</span>
                      )}
                      {row.reason === "qualifying" && (
                        <span className="block text-xs text-line-dim">First match, no change</span>
                      )}
                    </td>
                    <td className={`${td} tabular-nums`}>{row.change > 0 ? `+${row.change}` : row.change}</td>
                    <td className={`${td} tabular-nums`}>{row.new}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Block>

          <Block title="Recent matches" empty="No finished matches." count={player.matches.length}>
            <ul className="divide-y divide-line/10 text-sm">
              {player.matches.map((match) => (
                <li key={match.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span>{match.teams.map((team) => team.map((p) => p.name).join(" & ")).join(" vs ")}</span>
                  <span className="text-line-dim">
                    {match.score || match.status} · {when(match.ended_at ?? null)}
                  </span>
                </li>
              ))}
            </ul>
          </Block>

          <Block title="Bookings" empty="No bookings." count={player.bookings.length}>
            <table className={table}>
              <thead>
                <tr>
                  <th className={th}>Reference</th>
                  <th className={th}>Where</th>
                  <th className={th}>When</th>
                  <th className={th}>Status</th>
                  <th className={th}>Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/10">
                {player.bookings.map((booking) => (
                  <tr key={booking.id}>
                    <td className={`${td} font-condensed`}>{booking.reference}</td>
                    <td className={td}>
                      {booking.venue}
                      {booking.court && <span className="block text-xs text-line-dim">{booking.court}</span>}
                    </td>
                    <td className={td}>{when(booking.starts_at)}</td>
                    <td className={`${td} capitalize`}>{booking.status.replace("_", " ")}</td>
                    <td className={`${td} tabular-nums`}>₱{booking.amount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Block>

          <Block
            title="Open play"
            empty="Hasn't joined an open play session."
            count={player.open_play.length}
          >
            <ul className="divide-y divide-line/10 text-sm">
              {player.open_play.map((row) => (
                <li key={row.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span className="font-semibold">{row.title}</span>
                  <span className="text-line-dim">
                    {when(row.starts_at)} · {row.registration.replace("_", " ")} · {row.games_played} games
                  </span>
                </li>
              ))}
            </ul>
          </Block>

          <Block title="Tournaments" empty="Hasn't entered a tournament." count={player.tournaments.length}>
            <ul className="divide-y divide-line/10 text-sm">
              {player.tournaments.map((row) => (
                <li key={row.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span className="font-semibold">{row.name}</span>
                  <span className="text-line-dim">
                    {when(row.starts_at)} · {row.entry_status.replace("_", " ")}
                  </span>
                </li>
              ))}
            </ul>
          </Block>
        </>
      )}

      {activity.owned_venues.map((venue) => (
        <section key={venue.id} className={card} aria-label={`Venue ${venue.name}`}>
          <SectionHeader
            title={venue.name}
            action={
              <Link to={`/venues/${venue.id}`} className="text-sm font-semibold text-accent hover:underline">
                Open venue
              </Link>
            }
          />
          <p className="mt-2 text-sm">
            <SubscriptionLine subscription={venue.subscription} />
          </p>
          {venue.subscription && (
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-xs text-line-dim">Started</dt>
                <dd className="font-semibold">{when(venue.subscription.starts_at)}</dd>
              </div>
              <div>
                <dt className="text-xs text-line-dim">
                  {venue.subscription.status === "trialing" ? "Trial ends" : "Period ends"}
                </dt>
                <dd className="font-semibold">{when(venue.subscription.ends_at)}</dd>
              </div>
              <div>
                <dt className="text-xs text-line-dim">Renewal</dt>
                <dd className="font-semibold">{venue.subscription.renews ? "By invoice" : "Won't renew"}</dd>
              </div>
              <div>
                <dt className="text-xs text-line-dim">Amount due</dt>
                <dd className="font-semibold tabular-nums">₱{venue.subscription.amount_due}</dd>
              </div>
            </dl>
          )}
          {venue.plan_features && (
            <p className="mt-3 text-sm text-line-dim">
              {venue.plan_features.name}: up to {venue.plan_features.limits.courts ?? "unlimited"} courts and{" "}
              {venue.plan_features.limits.staff ?? "unlimited"} staff.{" "}
              {Object.entries(venue.plan_features.features)
                .filter(([, on]) => on)
                .map(([name]) => name.replace("_", " "))
                .join(", ") || "No extra features"}
              .
            </p>
          )}
          <h3 className="mt-4 text-sm font-semibold">Payments</h3>
          {venue.payments.length === 0 ? (
            <p className="mt-1 text-sm text-line-dim">No invoices yet.</p>
          ) : (
            <div className="mt-2 overflow-x-auto">
              <table className={table}>
                <thead>
                  <tr>
                    <th className={th}>Invoice</th>
                    <th className={th}>Issued</th>
                    <th className={th}>Amount</th>
                    <th className={th}>Status</th>
                    <th className={th}>Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/10">
                  {venue.payments.map((invoice) => (
                    <tr key={invoice.id}>
                      <td className={`${td} font-condensed`}>{invoice.invoice_number}</td>
                      <td className={td}>{when(invoice.issued_at)}</td>
                      <td className={`${td} tabular-nums`}>₱{invoice.amount}</td>
                      <td className={`${td} capitalize`}>
                        {invoice.status}
                        {invoice.paid_at && (
                          <span className="block text-xs text-line-dim">Paid {when(invoice.paid_at)}</span>
                        )}
                      </td>
                      <td className={td}>{invoice.payment_reference ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <h3 className="mt-4 text-sm font-semibold">
            Staff ({venue.staff.length}) · {venue.courts} courts
          </h3>
          {venue.staff.length === 0 ? (
            <p className="mt-1 text-sm text-line-dim">No staff yet.</p>
          ) : (
            <ul className="mt-1 divide-y divide-line/10 text-sm">
              {venue.staff.map((person) => (
                <li key={person.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <Link to={`/users/${person.id}`} className="font-semibold hover:text-accent">
                    {person.name}
                  </Link>
                  <span className="text-line-dim">
                    {staffRoleLabels[person.staff_role] ?? person.staff_role} · last active{" "}
                    {person.last_active_at ? ago(person.last_active_at) : "unknown"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      {activity.staff_at.length > 0 && (
        <Block title="Works at" empty="" count={activity.staff_at.length}>
          <ul className="divide-y divide-line/10 text-sm">
            {activity.staff_at.map((place) => (
              <li key={place.venue.id} className="py-2">
                <span className="font-semibold">{place.venue.name}</span>
                <span className="text-line-dim">
                  {" "}
                  · {staffRoleLabels[place.staff_role] ?? place.staff_role}
                  {place.owner && (
                    <>
                      {" "}
                      · owner{" "}
                      <Link to={`/users/${place.owner.id}`} className="text-accent hover:underline">
                        {place.owner.name}
                      </Link>
                    </>
                  )}
                  {place.status !== "active" && ` · ${place.status}`}
                </span>
                {place.permissions.length > 0 && (
                  <span className="block text-xs text-line-dim">
                    Extra permissions: {place.permissions.join(", ")}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {organizer && (
        <>
          <section className={card} aria-label="Organizer">
            <SectionHeader title="Organizer" />
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-line-dim">Organization</dt>
                <dd className="font-semibold">
                  {organizer.clubs.map((club) => club.name).join(", ") || "None yet"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-line-dim">Events run</dt>
                <dd className="font-semibold tabular-nums">
                  {organizer.events.open_play} open play · {organizer.events.tournaments} tournaments
                </dd>
                <dd className="text-xs text-line-dim">
                  {organizer.events.active_open_play + organizer.events.active_tournaments} running now
                </dd>
              </div>
              <div>
                <dt className="text-xs text-line-dim">Plan</dt>
                <dd className="font-semibold">No subscription</dd>
                <dd className="text-xs text-line-dim">Organizer plans aren't offered yet.</dd>
              </div>
            </dl>
          </section>
          <Block title="Upcoming events" empty="Nothing scheduled." count={organizer.upcoming.length}>
            <EventList events={organizer.upcoming} />
          </Block>
          <Block
            title="Open play history"
            empty="No sessions yet."
            count={organizer.open_play_history.length}
          >
            <EventList events={organizer.open_play_history} />
          </Block>
          <Block
            title="Tournament history"
            empty="No tournaments yet."
            count={organizer.tournament_history.length}
          >
            <EventList events={organizer.tournament_history} />
          </Block>
        </>
      )}
    </div>
  );
}

function EventList({ events }: { events: NonNullable<UserActivity["organizer"]>["upcoming"] }) {
  return (
    <ul className="divide-y divide-line/10 text-sm">
      {events.map((event) => (
        <li key={`${event.type}-${event.id}`} className="flex flex-wrap justify-between gap-2 py-2">
          <span className="font-semibold">{event.title}</span>
          <span className="text-line-dim capitalize">
            {event.type === "tournament" ? "Tournament" : "Open play"} · {when(event.starts_at)} ·{" "}
            {event.status.replace("_", " ")}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Confirm an email address the person couldn't confirm, with a reason kept on record. */
export function VerifyEmailPanel({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const verify = useVerifyUserEmail(id);
  const toast = useToast();
  const err = verify.error instanceof ApiError ? verify.error : null;
  return (
    <section className={card} aria-label="Email address">
      <SectionHeader title="Email address" />
      <p className="mt-2 text-sm text-line-dim">{name} hasn't confirmed their email yet.</p>
      <Button className="mt-3" onClick={() => setOpen(true)}>
        Confirm email address
      </Button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={`Confirm ${name}'s email?`}
        description="Only when you've checked the address belongs to them. The reason is kept in the audit log."
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            verify.mutate(reason.trim(), {
              onSuccess: () => {
                toast({ tone: "success", message: "Email address confirmed." });
                setOpen(false);
              },
            });
          }}
        >
          <Field label="How you checked" error={err?.field("reason") ?? (err ? err.message : undefined)}>
            {(p) => (
              <Textarea
                {...p}
                rows={3}
                maxLength={300}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            )}
          </Field>
          <div className="flex gap-2">
            <Button
              type="submit"
              variant="primary"
              loading={verify.isPending}
              disabled={reason.trim().length < 10}
            >
              Confirm email
            </Button>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </form>
      </Sheet>
    </section>
  );
}
