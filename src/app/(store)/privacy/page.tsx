import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal";
import { brand } from "@/config/brand";

export const metadata: Metadata = { title: "Privacy Policy", description: "What this website stores about you, why, and how to have it removed.", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return <LegalPage title="Privacy Policy" intro={`This page explains what ${brand.name} stores when you use this website, and what you can ask for.`} sections={[
    { title: "What we collect", body: ["Orders: your name, phone number, delivery address, what you ordered, and your email address if you give it.", "Messages: your name, phone number, email address if you give it, and what you write.", "Custom artwork requests: the same details, plus your preferred size, budget, description and any photographs you attach.", "Accounts: your name, email address, optional phone number and city, your saved addresses and the artworks you save. Your password is handled by our authentication provider in hashed form. We never see it."] },
    { title: "Why we collect it", body: ["To deliver your orders, to answer you, to prepare and carry out custom artwork, and to keep your wishlist and account working. We do not sell personal information, and this website has no advertising or analytics trackers."] },
    { title: "Reference photographs", body: ["Photographs you attach to a commission request are kept in private storage. Only the artist can open them, and you can too if you were signed in when you sent them. Location data inside the photograph is removed when it is uploaded. They are not published without your permission."] },
    { title: "Cookies and device storage", body: ["When you sign in, a cookie keeps you signed in. Your wishlist (if you have no account) and recently viewed artworks are saved in your own browser and can be cleared there."] },
    { title: "Who processes the data", body: ["The website’s database, accounts and files are hosted by Supabase. Emails about your order are sent through Resend. The courier receives your name, phone number and address. If you choose to write to us on WhatsApp, Instagram, TikTok or Facebook, their own privacy policies apply to that conversation.", "To limit spam, we count form submissions using a scrambled version of your internet address, which is deleted after about a day."] },
    { title: "How long we keep it", body: ["To be confirmed by the business owner: how long orders, messages, requests and photographs are kept."] },
    { title: "Your choices", body: ["You can ask for a copy of your information, a correction, or its deletion by sending a message from the Contact page. You can edit your profile from My account at any time."] },
  ]} />;
}
