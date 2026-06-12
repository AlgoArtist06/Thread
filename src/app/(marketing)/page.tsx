import { type Metadata } from "next";
import Link from "next/link";

import { APP_DESCRIPTION } from "~/server/config";

export const metadata: Metadata = {
  title: "Thread — Your Gmail and Google Calendar, handled",
  description: APP_DESCRIPTION,
  openGraph: {
    title: "Thread — Your Gmail and Google Calendar, handled",
    description: APP_DESCRIPTION,
    type: "website",
  },
};

const features = [
  {
    title: "A calmer inbox",
    body: "Thread connects to your Gmail and triages what arrives: priority email surfaces first, newsletters and promotions step back. Archive, star, and reply without leaving your keyboard.",
  },
  {
    title: "Scheduling that just happens",
    body: "See your day alongside your mail, create events in plain language, and send calendar invitations to attendees automatically. Your Google Calendar stays the source of truth.",
  },
  {
    title: "An assistant that does the work",
    body: "Ask for a summary of a long thread, a drafted reply, or “find a slot with Maya next week” — the assistant reads only what you ask it to and acts with your permission.",
  },
];

const dataPractices = [
  {
    title: "Gmail",
    body: "Thread reads your messages to display your inbox and triage priorities, and sends email only when you press send. Your mail stays in your Gmail account — Thread does not copy your mailbox to its servers.",
  },
  {
    title: "Google Calendar",
    body: "Thread reads your events to show your schedule and creates or updates events only when you ask it to. It never touches calendar sharing or settings.",
  },
  {
    title: "Your control",
    body: "Disconnect Gmail or Calendar, revoke Thread's access, or delete your account and its data at any time from Settings — no email required.",
  },
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="mx-auto max-w-5xl px-5 pt-20 pb-16 text-center">
        <h1 className="mx-auto max-w-2xl font-serif text-5xl leading-tight tracking-tight text-ink">
          Your Gmail and Google Calendar, handled.
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-ink-soft">
          Thread is an AI-powered home for your email and schedule: a priority
          inbox, a calendar that understands plain language, and an assistant
          that drafts, summarizes, and schedules for you.
        </p>
        <div className="mt-8 flex items-center justify-center gap-3">
          <Link
            href="/signup"
            className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-paper transition duration-150 hover:bg-accent-deep"
          >
            Get started free
          </Link>
          <Link
            href="/signin"
            className="rounded-lg border border-line-strong bg-surface px-5 py-2.5 text-sm font-medium text-ink transition duration-150 hover:bg-hover"
          >
            Sign in
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-5xl gap-10 px-5 py-16 sm:grid-cols-3">
          {features.map((feature) => (
            <div key={feature.title}>
              <h2 className="text-base font-semibold text-ink">
                {feature.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                {feature.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Google data transparency — reviewed during OAuth verification. */}
      <section className="mx-auto max-w-5xl px-5 py-16">
        <h2 className="text-center font-serif text-3xl text-ink">
          How Thread uses your Google data
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-sm text-ink-soft">
          Thread asks only for the narrowest Google permissions its features
          need, and you grant each one separately.
        </p>
        <div className="mt-10 grid gap-8 sm:grid-cols-3">
          {dataPractices.map((practice) => (
            <div
              key={practice.title}
              className="rounded-xl border border-line bg-surface p-5"
            >
              <h3 className="text-sm font-semibold text-ink">
                {practice.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                {practice.body}
              </p>
            </div>
          ))}
        </div>
        <p className="mx-auto mt-8 max-w-2xl text-center text-xs leading-relaxed text-ink-faint">
          Thread&apos;s use and transfer of information received from Google
          APIs adheres to the{" "}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2 hover:text-ink"
          >
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements. Read more in our{" "}
          <Link
            href="/privacy"
            className="underline underline-offset-2 hover:text-ink"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </section>
    </>
  );
}
