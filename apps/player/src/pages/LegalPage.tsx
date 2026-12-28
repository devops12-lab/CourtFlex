import { Navigate } from "react-router";
import type { LegalType } from "@courtflex/api";
import { useLegalDocument } from "@courtflex/api";
import { ErrorState, Skeleton } from "@courtflex/ui";
import { SiteFooter, SiteHeader } from "./landing/SiteChrome";

/**
 * A published legal document (privacy policy / terms), open to everyone.
 * The HTML was sanitized by the server before storage.
 */
export function LegalPage({ type }: { type: LegalType }) {
  const doc = useLegalDocument(type);

  if (doc.isPending) {
    return (
      <div className="flex min-h-dvh flex-col">
        <SiteHeader />
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-10 pb-16 sm:px-6">
          <Skeleton className="h-10 w-2/3 rounded-lg" />
          <Skeleton className="mt-6 h-[28rem] rounded-2xl" />
        </main>
        <SiteFooter />
      </div>
    );
  }

  // Nothing published yet for this type.
  if (doc.error || !doc.data) {
    return (
      <div className="flex min-h-dvh flex-col">
        <SiteHeader />
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-10 pb-16 sm:px-6">
          <ErrorState
            message="This document hasn't been published yet. Check back soon."
            onRetry={() => doc.refetch()}
          />
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-10 pb-16 sm:px-6">
        <article aria-labelledby="legal-title" className="prose-courtflex">
          <p className="text-2xs font-bold tracking-[0.14em] text-accent uppercase">
            CourtFlex · {doc.data.type === "privacy_policy" ? "Privacy" : "Terms"}
          </p>
          <h1 id="legal-title" className="mt-2 text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
            {doc.data.title}
          </h1>
          <p className="mt-2 text-sm text-line-dim">
            Version {doc.data.version}
            {doc.data.effective_at && ` · Effective ${doc.data.effective_at}`}
          </p>

          <div
            className="legal-content mt-8"
            // Server-sanitized on save; scripts, handlers and javascript: URLs never reach storage.
            dangerouslySetInnerHTML={{ __html: doc.data.content }}
          />
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}

/** Keeps unknown types from rendering an empty page if a route is mistyped. */
export function LegalPageRedirect() {
  return <Navigate to="/" replace />;
}
