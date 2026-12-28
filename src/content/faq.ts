import { commissionFaqs, type Faq } from "./commissions";

export const faqGroups: { title: string; items: Faq[] }[] = [
  { title: "Buying a piece", items: [
    { q: "How do I buy a painting?", a: "Open the artwork, press Buy now, and give your name, phone number and address. The piece is held for you, and the studio calls or messages to confirm. You pay in cash when it arrives. The website never asks for card details." },
    { q: "Do I need an account?", a: "No. You can order, ask questions and request custom artwork without one. An account keeps your wishlist on all of your devices, saves your addresses, and lists the orders and requests you sent while signed in." },
    { q: "What do Available, Reserved and Sold out mean?", a: "Available pieces can be bought now. Reserved means somebody has just ordered it; you are welcome to ask to be next in line. Sold-out pieces stay on the wall as a record, and you can request something in the same spirit." },
    { q: "Can I ask for a lower price?", a: "You are welcome to ask. If a piece is above your budget, a smaller size or a work on paper is often a good way in." },
  ] },
  { title: "The artwork", items: [
    { q: "Are these originals or reproductions?", a: "Every artwork page says which it is. Originals are made by hand, once." },
    { q: "Will the colours match my screen?", a: "Closely, but not exactly. Screens differ, and paint changes with the light in a room. Ask for a photo or a short video in daylight if colour matters for your space." },
    { q: "Are the pieces framed?", a: "The artwork page says whether a frame is included. If it is not, ask about framing when you enquire." },
    { q: "How do I look after a painting?", a: "Keep it out of direct sun and away from damp walls, and dust it lightly with a soft, dry brush. Do not use water or cleaning products. Works on paper should be framed behind glass." },
  ] },
  { title: "Delivery and returns", items: [
    { q: "How much is delivery?", a: "Checkout shows the charge for your city before you order. The delivery page lists all the charges." },
    { q: "What if something arrives damaged?", a: "Photograph the parcel and the piece straight away and get in touch. The returns page explains more." },
    { q: "How do I follow my order?", a: "Use the tracking page with your order number and phone number. If you gave an email address, you will also get updates there." },
  ] },
  { title: "Commissions", items: commissionFaqs.slice(0, 4) },
];
