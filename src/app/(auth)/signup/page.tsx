import { type Metadata } from "next";
import { redirect } from "next/navigation";

import { SignUpForm } from "~/app/_components/auth/sign-up-form";
import { githubEnabled, googleEnabled } from "~/server/better-auth/config";
import { getSession } from "~/server/better-auth/server";

export const metadata: Metadata = {
  title: "Create account · Thread",
};

export default async function SignUpPage() {
  const session = await getSession();
  if (session) redirect("/chat");

  return (
    <SignUpForm
      socialEnabled={{ google: googleEnabled, github: githubEnabled }}
    />
  );
}
