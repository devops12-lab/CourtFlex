import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { useMe, useTournamentHosts } from "@courtflex/api";
import { ErrorState, PageHeader, Skeleton, useToast } from "@courtflex/ui";
import { TournamentWizard } from "@courtflex/features";
import { PageBack } from "../../components/PageBack";

/**
 * Run a tournament: for a venue the person owns or manages, a club they run
 * (the club picks a venue), or under their own account when they have neither.
 */
export function NewTournamentPage() {
  const me = useMe();
  const hosts = useTournamentHosts(!!me.data);
  const navigate = useNavigate();
  const toast = useToast();
  // Opened at /tournaments/new by the public list, or at /organizer/tournaments/new by an organizer.
  const listPath = useLocation().pathname.startsWith("/organizer")
    ? "/organizer/tournaments"
    : "/tournaments";

  if (me.isPending || hosts.isPending) return <Skeleton className="mx-auto h-96 max-w-6xl rounded-2xl" />;
  if (!me.data) return <Navigate to="/login" state={{ from: "/tournaments/new" }} replace />;
  if (hosts.error) return <ErrorState message={hosts.error.message} onRetry={() => hosts.refetch()} />;
  if (!hosts.data.length)
    return (
      <div className="mx-auto max-w-xl py-10">
        <h1 className="app-page-title">Run a tournament</h1>
        <p className="mt-3 text-line-dim">
          Tournaments are run by a venue's owner or managers, or by a club's owner and admins. Start a club,
          or ask your venue to run one.
        </p>
        <Link
          to={listPath}
          className="mt-6 inline-block font-semibold text-accent underline underline-offset-4"
        >
          See tournaments
        </Link>
      </div>
    );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      <PageBack to={listPath}>Tournaments</PageBack>
      <PageHeader
        eyebrow="Competition"
        title="Run a tournament"
        description="Players register on its page. When you start it, the draw is seeded by rating and every match is scored live."
      />
      <TournamentWizard
        hosts={hosts.data}
        timeZone="Asia/Manila"
        onCancel={() => navigate(listPath)}
        onCreated={(t) => {
          toast({
            tone: "success",
            message:
              t.court_request?.status === "pending"
                ? `Saved. ${t.venue.name} was asked to approve the courts. You're told when they answer.`
                : `${t.name} is taking entries.`,
          });
          navigate(`${listPath}/${t.slug}`);
        }}
      />
    </div>
  );
}
