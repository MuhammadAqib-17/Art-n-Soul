export const commissionSteps = [
  { title: "Tell her your idea", short: "Send the form with a photo or a few lines. No sketching skills needed.", long: "Fill in the request form with what you have in mind, a rough size and a budget. Attach up to five reference photographs if you have them. A clear, well-lit photo makes the biggest difference to a portrait." },
  { title: "Agree the details", short: "Size, medium, price and date are settled before any paint is mixed.", long: "The artist replies to talk through the composition, medium, size and colours. You get a price and an expected date, and nothing starts until you are happy with both." },
  { title: "See it take shape", short: "You get a look at the early stage, while changes are still easy.", long: "You receive a photograph at the drawing or underpainting stage. This is the best moment to ask for changes, because everything can still move." },
  { title: "Bring it home", short: "Approve the finished piece, then arrange collection or delivery.", long: "You approve photographs of the finished piece in daylight. Packing, collection and delivery are arranged with you directly." },
] as const;

export type Faq = { q: string; a: string };
export const commissionFaqs: Faq[] = [
  { q: "What kind of photograph works for a portrait?", a: "One where the face is sharp and lit from one side, ideally by a window. The original file from the phone is much better than a copy forwarded through a messaging app. If you only have an old or damaged photo, send it anyway and ask." },
  { q: "How is the price decided?", a: "Mostly by size, medium and the number of people in the picture. A small pencil portrait costs far less than a large oil. A budget on the form helps the artist suggest something realistic, and it does not commit you to anything." },
  { q: "How long does it take?", a: "It depends on the size, the medium and what is already on the easel. Oil in particular needs time to dry. You will be given an expected date before work begins, so mention early if the piece is for a birthday or a wedding." },
  { q: "Can I ask for changes?", a: "Yes. You will see the piece at an early stage, and that is the time to move things around. Small adjustments are usually possible near the end as well." },
  { q: "Who sees the photographs I upload?", a: "Only the artist. Reference images go into private storage and are never published. If you would like your finished piece kept out of the gallery too, just say so." },
];
