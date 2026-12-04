import { useState } from "react";
import { useNavigate } from "react-router";
import { LayoutGrid, Plus, Wrench } from "lucide-react";
import type { Court } from "@courtflex/api";
import { formatMoney, useCourts, useCreateCourt, useSubscription } from "@courtflex/api";
import { Button, cn, DataTable, EmptyState, ErrorState, PageHeader, Sheet, useToast } from "@courtflex/ui";
import { useClubContext } from "../../app/club-context";
import { ReadOnlyNote } from "../../shared/FormFeedback";
import { PortalEyebrow, PortalPage } from "../../shared/PageChrome";
import { CourtForm, courtStatusLabels } from "./CourtForm";
import { ClosuresSection } from "./ClosuresSection";

export function CourtsPage() {
  const { club, can } = useClubContext();
  const courts = useCourts(club.id);
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const canEdit = can("manageCourts") && !club.read_only;
  const rows = courts.data ?? [];
  const open = rows.filter((c) => c.status === "active").length;
  const attention = rows.filter((c) => c.status !== "active").length;

  return (
    <PortalPage>
      <PageHeader
        eyebrow={<PortalEyebrow icon={LayoutGrid}>Your playing surface</PortalEyebrow>}
        title="Courts"
        description="Each court has its own hours and rates. Open a court to change them."
        actions={
          canEdit ? (
            <Button variant="primary" onClick={() => setAdding(true)}>
              <Plus className="size-4" aria-hidden />
              Add court
            </Button>
          ) : undefined
        }
      />

      <div className="mt-4">
        <ReadOnlyNote />
      </div>

      {courts.data && rows.length > 0 && (
        <div className="app-card mt-5 grid grid-cols-3 divide-x divide-line/10 overflow-hidden sm:mt-6">
          <CourtCount label="Courts" value={rows.length} />
          <CourtCount label="Bookable" value={open} tone="field" />
          <CourtCount label="Needs attention" value={attention} tone={attention > 0 ? "amber" : undefined} />
        </div>
      )}

      <CourtUsage />

      <section className="mt-6" aria-label="Courts">
        {courts.error ? (
          <ErrorState message={courts.error.message} onRetry={() => courts.refetch()} />
        ) : (
          <DataTable<Court>
            caption={`Courts at ${club.name}`}
            rows={courts.data}
            loading={courts.isPending}
            rowKey={(c) => c.id}
            onRowClick={(c) => navigate(c.id)}
            rowActionLabel={(c) => `Open ${c.name}`}
            minWidth={360}
            empty={
              <EmptyState
                title="No courts yet"
                body="Add your first court so players can find and book it."
              />
            }
            columns={[
              { key: "name", header: "Court", cell: (c) => c.name },
              {
                key: "type",
                header: "Type",
                cell: (c) => (
                  <span className="capitalize">
                    {c.indoor_outdoor}, {c.surface_type.toLowerCase()}
                  </span>
                ),
                hideOnMobile: true,
              },
              {
                key: "status",
                header: "Status",
                cell: (c) => (
                  <span className={cn(c.status !== "active" && "text-signal-amber")}>
                    {courtStatusLabels[c.status]}
                  </span>
                ),
              },
              {
                key: "rate",
                header: "Base rate",
                numeric: true,
                cell: (c) => `${formatMoney(c.base_price)}/h`,
              },
            ]}
          />
        )}
      </section>

      <ClosuresSection />

      <AddCourtSheet open={adding} onClose={() => setAdding(false)} />
    </PortalPage>
  );
}

function CourtCount({ label, value, tone }: { label: string; value: number; tone?: "field" | "amber" }) {
  return (
    <div className="min-w-0 px-3 py-3.5 sm:px-5">
      <p className="truncate text-[0.6rem] font-bold tracking-[0.12em] text-line-dim uppercase">{label}</p>
      <p
        className={cn(
          "mt-1 text-2xl leading-none font-extrabold font-condensed",
          tone === "field" && "text-success",
          tone === "amber" && "text-signal-amber",
        )}
      >
        {value}
      </p>
    </div>
  );
}

/** Plan usage, for people who can see the plan. Others still get the server's message if they hit the limit. */
function CourtUsage() {
  const { club, can } = useClubContext();
  const sub = useSubscription(club.id, can("manageClubSubscription"));
  const e = sub.data?.entitlements.find((x) => x.feature_key === "courts");
  if (!e || e.usage === undefined || !Number.isFinite(Number(e.limit_value))) return null;
  const limit = Number(e.limit_value);
  const full = e.usage >= limit;
  const pct = limit > 0 ? Math.min((e.usage / limit) * 100, 100) : 0;

  return (
    <div
      className={cn("app-panel mt-4 overflow-hidden p-4 sm:mt-5 sm:p-5", full && "border-signal-amber/35")}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-xl border",
              full
                ? "border-signal-amber/30 bg-signal-amber/10 text-signal-amber"
                : "border-field/25 bg-field/10 text-success",
            )}
          >
            {full ? <Wrench className="size-4" aria-hidden /> : <LayoutGrid className="size-4" aria-hidden />}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold">Plan capacity</p>
            <p className="text-sm text-line-dim">
              {e.usage} of {e.limit_value} courts on the {sub.data!.plan.name} plan
            </p>
          </div>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold",
            full
              ? "border-signal-amber/30 bg-signal-amber/10 text-signal-amber"
              : "border-line/10 bg-court-raised/40 text-line-dim",
          )}
        >
          {full ? "Change plan to add more" : `${limit - e.usage} available`}
        </span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-court-raised">
        <span
          className={cn("block h-full rounded-full", full ? "bg-signal-amber" : "bg-field")}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function AddCourtSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { club } = useClubContext();
  const create = useCreateCourt(club.id);
  const toast = useToast();
  const navigate = useNavigate();

  return (
    <Sheet
      open={open}
      onClose={() => {
        create.reset();
        onClose();
      }}
      title="Add court"
      description="It starts with the same opening hours as your other courts. Adjust them after saving."
    >
      {open && (
        <CourtForm
          submitLabel="Add court"
          pending={create.isPending}
          error={create.error}
          onSubmit={(input) =>
            create.mutate(input, {
              onSuccess: (court) => {
                toast({ tone: "success", message: `${court.name} added.` });
                onClose();
                navigate(court.id);
              },
            })
          }
        />
      )}
    </Sheet>
  );
}
