import { Navigate } from "react-router";
import type { LegalType } from "@courtflex/api";
import { SiteFooter, SiteHeader } from "./landing/SiteChrome";

/**
 * Static legal pages (Privacy Policy and Terms & Conditions), open to everyone
 * with no backend dependency.
 */
export function LegalPage({ type }: { type: LegalType }) {
  const isPrivacy = type === "privacy_policy";

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-10 pb-16 sm:px-6">
        <article aria-labelledby="legal-title" className="prose-courtflex">
          <p className="text-2xs font-bold tracking-[0.14em] text-accent uppercase">
            CourtFlex · {isPrivacy ? "Privacy" : "Terms"}
          </p>
          <h1 id="legal-title" className="mt-2 text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
            {isPrivacy ? "Privacy Policy" : "Terms and Conditions"}
          </h1>
          <p className="mt-2 text-sm text-line-dim">Version 1 · Effective December 2026</p>

          <div className="legal-content mt-8">
            {isPrivacy ? <PrivacyPolicyContent /> : <TermsAndConditionsContent />}
          </div>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}

function PrivacyPolicyContent() {
  return (
    <>
      <p>
        This policy describes how CourtFlex handles personal data under the Philippines&apos; Data Privacy Act
        of 2012 (RA 10173).
      </p>

      <h2>1. Who we are</h2>
      <p>
        CourtFlex is a pickleball court management platform operated in the Philippines. For privacy
        inquiries, contact us at <strong>support@courtflex.online</strong>.
      </p>

      <h2>2. Information we collect</h2>
      <ul>
        <li>
          <strong>Account information:</strong> name, email address, optional phone number, and the avatar
          style you choose for your profile.
        </li>
        <li>
          <strong>Player location:</strong> the barangay, city/municipality and province you register as your
          ranking home. We use normalized geographic identifiers (PSGC codes), not your street address, and
          we do not display your exact address publicly.
        </li>
        <li>
          <strong>Bookings and participation:</strong> courts you book, open play sessions and tournaments
          you join, and the payment receipts you upload.
        </li>
        <li>
          <strong>Payments:</strong> payment channel, amount, transaction reference and payment status. We do
          not store card numbers or e-wallet credentials.
        </li>
        <li>
          <strong>Technical data:</strong> session cookies needed to keep you signed in, and limited local
          storage on your device for offline functionality.
        </li>
      </ul>

      <h2>3. How we use it</h2>
      <p>
        We use your information to run your account, court bookings, open play sessions and tournaments; to
        place you on leaderboards matching your registered location; to let venue staff verify your payments;
        and to send service messages such as verification codes and booking confirmations.
      </p>

      <h2>4. What is public</h2>
      <p>
        Your player name, chosen avatar and rating are visible on leaderboards and event rosters. If you set
        your profile to private, you are hidden from other players&apos; leaderboards. Your exact home
        barangay is only shown at city level or wider.
      </p>

      <h2>5. Offline storage</h2>
      <p>
        The app can store pending bookings and scores on your device so they survive lost connections.
        Clearing the app&apos;s storage removes this pending work — it is never uploaded to third parties.
      </p>

      <h2>6. Sharing and third parties</h2>
      <p>
        Venue owners and the staff at venues where you play see the bookings and payments relevant to them.
        Maps open in external map providers only when you tap &ldquo;Get directions&rdquo;. We do not sell
        personal data.
      </p>

      <h2>7. Retention and deletion</h2>
      <p>
        Booking and payment records are retained so venues can meet their accounting obligations. You may
        request closure of your account; records required for accounting are kept in anonymized form.
      </p>

      <h2>8. Your rights</h2>
      <p>
        Under the Data Privacy Act you may request access to, correction of, or deletion of your personal
        data, and lodge a complaint with the National Privacy Commission. Contact us using the details above.
      </p>

      <h2>9. Changes</h2>
      <p>
        When this policy changes materially, we will update the version and effective date on this page and
        ask you to review the updated policy before continuing to use changed features.
      </p>
    </>
  );
}

function TermsAndConditionsContent() {
  return (
    <>
      <p>These terms govern your use of CourtFlex to book courts, join open play and enter tournaments.</p>

      <h2>1. Eligibility</h2>
      <p>
        You need an active account to book courts, join open play or enter tournaments. Provide accurate
        details and keep your password private.
      </p>

      <h2>2. Bookings</h2>
      <p>
        Bookings are paid directly at the venue or through the payment channels the venue lists. Cancellation
        windows are set by each venue and shown before you pay. Court fees and session fees are separate.
      </p>

      <h2>3. Open play and tournaments</h2>
      <p>
        Organizers set eligibility, fees and formats. Check in on time: unclaimed slots may be given to the
        waitlist. Results you submit must be accurate — confirmed scores update your rating.
      </p>

      <h2>4. Rankings integrity</h2>
      <p>
        One rating per player per format, based on confirmed results only. Do not submit false results, farm
        ratings, or move your registered location repeatedly to easier leaderboards; location changes are
        rate-limited and logged, and manipulation may lead to suspension.
      </p>

      <h2>5. Payments and subscriptions</h2>
      <p>
        Subscription plans for venues are billed per invoice; venue owners are responsible for paying on
        time. Player entry fees are paid to the organizer through the channels they list.
      </p>

      <h2>6. Conduct</h2>
      <p>
        Treat players, staff and venues with respect. CourtFlex may suspend accounts that abuse players,
        venues or the platform.
      </p>

      <h2>7. Availability and liability</h2>
      <p>
        We aim for high availability but do not guarantee uninterrupted service. CourtFlex is not a party to
        disputes between players, organizers and venues; we may help resolve them, but payment obligations
        run between those parties.
      </p>

      <h2>8. Changes</h2>
      <p>
        We may update these terms from time to time. Material changes will be reflected by an updated version
        and effective date on this page.
      </p>

      <h2>9. Contact</h2>
      <p>
        Questions about these terms? Reach us at <strong>support@courtflex.online</strong>.
      </p>
    </>
  );
}

/** Keeps unknown types from rendering an empty page if a route is mistyped. */
export function LegalPageRedirect() {
  return <Navigate to="/" replace />;
}
