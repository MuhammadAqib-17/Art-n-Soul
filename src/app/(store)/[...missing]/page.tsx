import { notFound } from "next/navigation";

/** Sends unknown addresses to the styled 404 page, with the normal header and footer. */
export default function Missing() {
  notFound();
}
