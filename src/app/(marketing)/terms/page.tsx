import { type Metadata } from "next";
import Link from "next/link";

import { SUPPORT_EMAIL } from "~/server/config";

export const metadata: Metadata = {
  title: "Terms of Service · Thread",
  description:
    "The terms that govern your use of Thread, the AI-powered email and calendar application.",
};

const LAST_UPDATED = "June 12, 2026";

export default function TermsPage() {
  return (
    <article className="prose prose-sm mx-auto max-w-3xl px-5 py-14 prose-headings:font-serif prose-headings:font-normal prose-headings:text-ink prose-p:text-ink-soft prose-li:text-ink-soft prose-a:text-accent prose-strong:text-ink">
      <h1>Terms of Service</h1>
      <p>
        <em>Last updated: {LAST_UPDATED}</em>
      </p>
      <p>
        These terms govern your use of Thread (&quot;the Service&quot;). By
        creating an account or using the Service you agree to them. If you do
        not agree, do not use the Service.
      </p>

      <h2>1. The Service</h2>
      <p>
        Thread is an application that connects to your Google account, with
        your permission, to display and organize your Gmail, manage your
        Google Calendar, and provide AI-assisted features such as triage,
        summaries, and drafting. The Service is provided by Thread
        (&quot;we&quot;, &quot;us&quot;).
      </p>

      <h2>2. Your account</h2>
      <ul>
        <li>You must provide accurate information when registering.</li>
        <li>
          You are responsible for activity under your account and for keeping
          your credentials secure.
        </li>
        <li>You must be at least 16 years old to use the Service.</li>
      </ul>

      <h2>3. Your content and your Google data</h2>
      <ul>
        <li>
          Your email, calendar events, and conversations remain yours. You
          grant us only the limited rights needed to operate the Service —
          for example, fetching a message from the Gmail API so we can display
          it to you.
        </li>
        <li>
          Google integrations are optional and connected per-feature. You can
          disconnect them, or delete your account and data, at any time from{" "}
          <Link href="/settings">Settings</Link>. Our{" "}
          <Link href="/privacy">Privacy Policy</Link> describes how data is
          handled and deleted.
        </li>
      </ul>

      <h2>4. Acceptable use</h2>
      <p>You agree not to use the Service to:</p>
      <ul>
        <li>send spam, malware, or unlawful content;</li>
        <li>violate Google&apos;s or any third party&apos;s terms;</li>
        <li>
          probe, disrupt, or attempt to gain unauthorized access to the
          Service or other users&apos; data;
        </li>
        <li>resell or white-label the Service without our permission.</li>
      </ul>

      <h2>5. AI features</h2>
      <p>
        AI-generated summaries, classifications, and drafts can be wrong.
        Review AI output before relying on it or sending it. You are
        responsible for email you send and events you create, including those
        composed with AI assistance.
      </p>

      <h2>6. Availability and changes</h2>
      <p>
        We may add, change, or remove features, and we may suspend or
        terminate the Service or your access to it for breach of these terms.
        You may stop using the Service and delete your account at any time.
      </p>

      <h2>7. Disclaimers</h2>
      <p>
        The Service is provided &quot;as is&quot; without warranties of any
        kind, express or implied, including fitness for a particular purpose
        and non-infringement. We do not warrant that the Service will be
        uninterrupted or error-free.
      </p>

      <h2>8. Limitation of liability</h2>
      <p>
        To the maximum extent permitted by law, we are not liable for
        indirect, incidental, special, consequential, or punitive damages, or
        loss of data, profits, or revenue, arising from your use of the
        Service. Our aggregate liability is limited to the greater of the
        amount you paid us in the twelve months before the claim or USD 50.
      </p>

      <h2>9. Changes to these terms</h2>
      <p>
        We may update these terms; material changes will be reflected on this
        page with an updated date. Continuing to use the Service after changes
        take effect constitutes acceptance.
      </p>

      <h2>10. Contact</h2>
      <p>
        Questions about these terms:{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>
    </article>
  );
}
