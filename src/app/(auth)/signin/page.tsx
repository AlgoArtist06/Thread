import { type Metadata } from "next";
import { redirect } from "next/navigation";

import { SignInForm } from "~/app/_components/auth/sign-in-form";
import { githubEnabled, googleEnabled } from "~/server/better-auth/config";
import { getSession } from "~/server/better-auth/server";

export const metadata: Metadata = {
  title: "Log in · Thread",
};

export default async function SignInPage() {
  const session = await getSession();
  if (session) redirect("/chat");

  return (
    <SignInForm
      socialEnabled={{ google: googleEnabled, github: githubEnabled }}
    />
  );
}
