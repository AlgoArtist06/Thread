"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { authClient } from "~/server/better-auth/client";
import { Field, PasswordField } from "./field";
import { SocialButtons } from "./social-buttons";

export function SignUpForm({
  socialEnabled,
}: {
  socialEnabled: { google: boolean; github: boolean };
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPasswordError(undefined);

    const form = new FormData(e.currentTarget);
    const password = form.get("password") as string;
    if (password.length < 8) {
      setPasswordError("Password must be at least 8 characters.");
      return;
    }

    const name = [form.get("firstName"), form.get("lastName")]
      .map((v) => (v as string).trim())
      .filter(Boolean)
      .join(" ");

    setIsPending(true);
    const { error } = await authClient.signUp.email({
      name,
      email: form.get("email") as string,
      password,
    });

    if (error) {
      setError(error.message ?? "Something went wrong. Please try again.");
      setIsPending(false);
      return;
    }

    router.push("/chat");
    router.refresh();
  }

  return (
    <div className="w-full max-w-md">
      <h1 className="font-serif text-3xl tracking-tight text-ink">
        Create an account
      </h1>
      <p className="mt-2.5 text-sm text-ink-soft">
        Already have an account?{" "}
        <Link
          href="/signin"
          className="font-medium text-accent underline underline-offset-2 transition duration-150 hover:text-ink-deep"
        >
          Log in
        </Link>
      </p>

      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-3.5">
        <div className="flex gap-3.5">
          <Field
            name="firstName"
            type="text"
            placeholder="First name"
            autoComplete="given-name"
            required
          />
          <Field
            name="lastName"
            type="text"
            placeholder="Last name"
            autoComplete="family-name"
          />
        </div>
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
          autoComplete="new-password"
          error={passwordError}
          required
        />

        <label className="mt-1 flex items-center gap-2.5 text-sm text-ink-soft">
          <input
            type="checkbox"
            required
            className="h-4 w-4 rounded border-line-strong accent-accent"
          />
          <span>
            I agree to the{" "}
            <Link
              href="/terms"
              target="_blank"
              className="text-ink underline underline-offset-2 transition duration-150 hover:text-ink"
            >
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              target="_blank"
              className="text-ink underline underline-offset-2 transition duration-150 hover:text-ink"
            >
              Privacy Policy
            </Link>
          </span>
        </label>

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
          {isPending ? "Creating account…" : "Create account"}
        </button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs text-ink-faint">
        <div className="h-px flex-1 bg-line" />
        Or register with
        <div className="h-px flex-1 bg-line" />
      </div>

      <SocialButtons enabled={socialEnabled} />
    </div>
  );
}
