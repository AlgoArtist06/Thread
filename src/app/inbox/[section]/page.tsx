import { type Metadata } from "next";
import { notFound } from "next/navigation";

import { isFolder, MAIL_SECTIONS } from "~/app/_components/mail/folders";
import { InboxPage } from "../inbox-page";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  const label = MAIL_SECTIONS.find((s) => s.id === section)?.label ?? "Inbox";
  return { title: `${label} · Thread` };
}

export default async function Page({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!isFolder(section)) notFound();
  return <InboxPage folder={section} />;
}
