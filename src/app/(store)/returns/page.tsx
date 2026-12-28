import type { Metadata } from "next";
import { PolicyText } from "@/components/site/legal";
import { getSiteSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Returns", description: "What to do if a piece arrives damaged or is not what you expected.", alternates: { canonical: "/returns" } };

const draft = `## If something arrives damaged
Photograph the parcel and the artwork straight away and contact the studio with your order number.

## If you change your mind
To be confirmed by the business owner: how many days you have, the condition the piece must be in, and who pays for the return courier.

## Custom artwork
To be confirmed by the business owner. Pieces made to your own request usually cannot be resold, so different conditions may apply.

## Refunds
To be confirmed by the business owner: how and when money paid in cash is returned.`;

export default async function ReturnsPage() {
  const { policies } = await getSiteSettings();
  return <PolicyText title="Returns" intro="What to do if something is wrong with your piece, or it is not what you expected." text={policies.returns || draft} draft={!policies.returns} />;
}
