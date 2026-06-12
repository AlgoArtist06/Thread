import { type Metadata } from "next";
import Link from "next/link";

import { SUPPORT_EMAIL } from "~/server/config";

export const metadata: Metadata = {
  title: "Privacy Policy · Thread",
  description:
    "How Thread collects, uses, protects, and deletes your data, including data accessed through the Gmail and Google Calendar APIs.",
};

const LAST_UPDATED = "June 12, 2026";

export default function PrivacyPage() {
  return (
    <article className="prose prose-sm mx-auto max-w-3xl px-5 py-14 prose-headings:font-serif prose-headings:font-normal prose-headings:text-ink prose-p:text-ink-soft prose-li:text-ink-soft prose-a:text-accent prose-strong:text-ink">
      <h1>Privacy Policy</h1>
      <p>
        <em>Last updated: {LAST_UPDATED}</em>
      </p>
      <p>
        Thread (&quot;we&quot;, &quot;us&quot;) is an email and calendar
        application that connects to your Google account to help you read,
        triage, and respond to email and manage your schedule. This policy
        explains what data we access, how we use it, how long we keep it, and
        how you can delete it.
      </p>

      <h2>Information we collect</h2>
      <ul>
        <li>
          <strong>Account information.</strong> Your name, email address, and
          profile image, provided when you create an account or sign in with
          Google or GitHub.
        </li>
        <li>
          <strong>Gmail data.</strong> With your permission, Thread accesses
          your Gmail messages through the Gmail API to display your inbox,
          show message content you open, triage priorities, and perform
          actions you request (archive, star, mark read, trash, send).
        </li>
        <li>
          <strong>Google Calendar data.</strong> With your permission, Thread
          accesses your calendar events through the Google Calendar API to
          display your schedule and to create, update, or delete events you
          ask for.
        </li>
        <li>
          <strong>Assistant conversations.</strong> Messages you exchange with
          the Thread assistant are stored so your conversation history is
          available across sessions.
        </li>
        <li>
          <strong>Email triage results.</strong> Thread stores a per-message
          priority and category label (for example &quot;high /
          meeting&quot;) so your priority inbox loads quickly. These labels
          contain no message content.
        </li>
      </ul>

      <h2>How we use Google user data</h2>
      <p>
        Thread&apos;s use and transfer of information received from Google
        APIs adheres to the{" "}
        <a
          href="https://developers.google.com/terms/api-services-user-data-policy"
          target="_blank"
          rel="noreferrer"
        >
          Google API Services User Data Policy
        </a>
        , including the <strong>Limited Use</strong> requirements.
        Specifically:
      </p>
      <ul>
        <li>
          Gmail and Calendar data is used <strong>only</strong> to provide the
          features you see in the app: your inbox, message view, priority
          triage, search, composing and sending mail, and calendar scheduling.
        </li>
        <li>
          Thread does <strong>not</strong> use Google user data for
          advertising, and does not sell it to anyone.
        </li>
        <li>
          Humans do not read your data, except with your explicit consent for
          support, when required for security, or to comply with law.
        </li>
        <li>
          Thread does <strong>not</strong> copy or sync your mailbox to its
          servers. Messages are fetched from the Gmail API when you view your
          inbox and are not retained beyond short-lived processing.
        </li>
        <li>
          To provide AI features (triage, summaries, drafting), relevant
          message excerpts are processed by the Google Gemini API at your
          direction. They are used solely to produce the response you
          requested and are not used to train generalized AI models.
        </li>
      </ul>

      <h2>Permissions you grant</h2>
      <p>
        Each integration is connected separately and only when you choose to
        connect it:
      </p>
      <ul>
        <li>
          <strong>Gmail</strong> (<code>gmail.modify</code>,{" "}
          <code>gmail.send</code>) — read and organize your mail, and send
          messages you compose.
        </li>
        <li>
          <strong>Google Calendar</strong> (<code>calendar.events</code>) —
          view and manage events. Thread cannot change calendar sharing or
          settings.
        </li>
      </ul>

      <h2>Data retention</h2>
      <ul>
        <li>
          OAuth tokens are stored encrypted and kept only while the
          integration is connected.
        </li>
        <li>
          Assistant conversations and triage labels are kept until you delete
          them or delete your account.
        </li>
        <li>
          When you disconnect an integration or delete your account, the
          associated tokens and stored data are deleted promptly (see below).
        </li>
      </ul>

      <h2>Disconnecting and deleting your data</h2>
      <ul>
        <li>
          <strong>Disconnect Google:</strong> In{" "}
          <Link href="/settings">Settings</Link>, you can disconnect Gmail and
          Calendar. This revokes Thread&apos;s access with Google and deletes
          the stored tokens and triage data.
        </li>
        <li>
          <strong>Delete your account:</strong> Also in Settings. This revokes
          Google access and permanently deletes your account, conversations,
          notifications, and all stored integration data.
        </li>
        <li>
          You can additionally revoke Thread&apos;s access at any time from
          your{" "}
          <a
            href="https://myaccount.google.com/permissions"
            target="_blank"
            rel="noreferrer"
          >
            Google Account permissions page
          </a>
          .
        </li>
      </ul>

      <h2>Security</h2>
      <p>
        All traffic is encrypted in transit with TLS. OAuth tokens are
        encrypted at rest with a dedicated key-encryption key. Access to
        production systems is restricted and audited. No method of storage is
        100% secure, but we treat your mailbox with the sensitivity it
        deserves.
      </p>

      <h2>Third-party services</h2>
      <p>Thread relies on the following processors to operate:</p>
      <ul>
        <li>Google (Gmail API, Google Calendar API, Gemini API)</li>
        <li>Our hosting and database infrastructure providers</li>
      </ul>

      <h2>Children</h2>
      <p>
        Thread is not directed to children under 16, and we do not knowingly
        collect data from them.
      </p>

      <h2>Changes to this policy</h2>
      <p>
        If we make material changes, we will update this page and the date
        above, and where appropriate notify you in the app.
      </p>

      <h2>Contact</h2>
      <p>
        Questions or data requests:{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
      </p>
    </article>
  );
}
