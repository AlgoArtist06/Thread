import Link from "next/link";

import { getSession } from "~/server/better-auth/server";

/**
 * Public marketing/legal chrome: homepage, /privacy, /terms. These pages are
 * reviewed during Google OAuth verification, so they must be reachable
 * logged-out and clearly link to each other.
 */
export default async function MarketingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getSession();

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-5">
          <Link href="/" className="font-serif text-xl text-ink italic">
            thread
          </Link>
          <nav className="flex items-center gap-5 text-sm">
            <Link
              href="/privacy"
              className="text-ink-soft transition duration-150 hover:text-ink"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className="text-ink-soft transition duration-150 hover:text-ink"
            >
              Terms
            </Link>
            {session ? (
              <Link
                href="/inbox"
                className="rounded-lg bg-accent px-3.5 py-1.5 text-sm font-medium text-paper transition duration-150 hover:bg-accent-deep"
              >
                Open Thread
              </Link>
            ) : (
              <Link
                href="/signin"
                className="rounded-lg bg-accent px-3.5 py-1.5 text-sm font-medium text-paper transition duration-150 hover:bg-accent-deep"
              >
                Sign in
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-5 py-6 text-xs text-ink-faint sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Thread. All rights reserved.</p>
          <nav className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-ink">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-ink">
              Terms of Service
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
