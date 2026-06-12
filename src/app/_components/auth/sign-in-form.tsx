"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { authClient } from "~/server/better-auth/client";
import { Field, PasswordField } from "./field";
import { SocialButtons } from "./social-buttons";

export function SignInForm({
  socialEnabled,
}: {
  socialEnabled: { google: boolean; github: boolean };
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsPending(true);

    const form = new FormData(e.currentTarget);
    const { error } = await authClient.signIn.email({
      email: form.get("email") as string,
      password: form.get("password") as string,
    });

    if (error) {
      setError(error.message ?? "Invalid email or password.");
      setIsPending(false);
      return;
    }

    router.push("/chat");
    router.refresh();
  }

  return (
    <div className="w-full max-w-md">
      <h1 className="font-serif text-3xl tracking-tight text-ink">
        Welcome back
      </h1>
      <p className="mt-2.5 text-sm text-ink-soft">
        Don&apos;t have an account?{" "}
        <Link
          href="/signup"
          className="font-medium text-accent underline underline-offset-2 transition duration-150 hover:text-ink-deep"
        >
          Sign up
        </Link>
      </p>

      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-3.5">
        <Field
          name="email"
          type="email"
          placeholder="Email"
          autoComplete="email"
          required
        />
        <PasswordField
          name="password"
          placeholder="Enter your password"
          autoComplete="current-password"
          required
        />

        {error && (
          <p className="rounded-lg border border-error/20 bg-error-tint px-3 py-2 text-sm text-error">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="mt-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-paper transition duration-150 hover:bg-accent-deep disabled:opacity-60"
        >
          {isPending ? "Logging in…" : "Log in"}
        </button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs text-ink-faint">
        <div className="h-px flex-1 bg-line" />
        Or continue with
        <div className="h-px flex-1 bg-line" />
      </div>

      <SocialButtons enabled={socialEnabled} />

      <p className="mt-6 text-center text-xs text-ink-faint">
        By continuing, you agree to our{" "}
        <Link href="/terms" className="underline underline-offset-2 hover:text-ink">
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline underline-offset-2 hover:text-ink">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
