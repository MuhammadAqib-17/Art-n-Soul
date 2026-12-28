import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal";
import { brand } from "@/config/brand";

export const metadata: Metadata = { title: "Terms and Conditions", description: "How orders, prices, commissions and artwork rights work on this website.", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return <LegalPage title="Terms and Conditions" intro={`These terms cover the use of the ${brand.name} website and the orders and requests you send through it.`} sections={[
    { title: "Orders", body: ["Placing an order holds the piece for a limited time while the studio contacts you. The sale is agreed when the studio confirms the order. If we cannot reach you, the order is cancelled and the piece goes back on sale.", "Payment is in cash on delivery. A custom artwork request is not an order and commits you to nothing."] },
    { title: "Prices and availability", body: [`Prices are shown in ${brand.currency} . Delivery is added at checkout, where you see the full amount before you order. Offers and coupons apply while they are running and cannot be exchanged for money.`] },
    { title: "Artwork descriptions", body: ["Sizes are approximate to within about a centimetre. Colours vary between screens. Handmade work has small irregularities, which are part of it and not a fault."] },
    { title: "Commissions", body: ["Work begins after the size, medium, price and expected date have been agreed. To be confirmed by the business owner: deposits, the number of revisions included, and what happens if a commission is cancelled."] },
    { title: "Reference images", body: ["When you send a photograph, you confirm that you are allowed to use it and that the people in it, or their guardians, would not object to a portrait being made."] },
    { title: "Delivery, damage and returns", body: ["The Delivery and Returns pages explain both."] },
    { title: "Copyright", body: ["Buying an original gives you the physical piece. The artist keeps the copyright, including the right to photograph and reproduce the image, unless something else is agreed in writing."] },
    { title: "Your account", body: ["Keep your password private and tell us if you think someone else has used your account. We may close accounts that are used to send spam or abuse."] },
    { title: "Governing law", body: ["To be confirmed by the business owner. The store is intended to operate under the laws of Pakistan."] },
  ]} />;
}
