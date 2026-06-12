import { type Metadata } from "next";

import { InboxPage } from "./inbox-page";

export const metadata: Metadata = {
  title: "Inbox · Thread",
};

export default function Page() {
  return <InboxPage folder="inbox" />;
}
