import type { Metadata } from "next";
import { ResourceManager, type Field } from "@/components/admin/resource-manager";
import { AdminHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { listResource } from "@/services/admin";
import type { Tables } from "@/types/database";

export const metadata: Metadata = { title: "Questions" };
const fields: Field[] = [
  { name: "topic", label: "Topic", type: "text", max: 60, placeholder: "Delivery", hint: "Questions with the same topic are grouped together." }, { name: "question", label: "Question", type: "text", max: 200 },
  { name: "answer", label: "Answer", type: "textarea", max: 2000 }, { name: "position", label: "Position", type: "number" }, { name: "is_published", label: "Show on the website", type: "checkbox", initial: true },
];

export default async function FaqsPage() {
  await requireAdmin();
  const rows = (await listResource("faqs")) as unknown as Tables<"faqs">[];
  return (
    <>
      <AdminHeader title="Questions and answers" text={rows.length ? "What the Questions and answers page shows." : "The website shows a built-in set for now. As soon as you publish one of your own, only yours are shown."} />
      <ResourceManager kind="faqs" one="question" many="questions of your own" fields={fields} rows={rows.map((f) => ({ id: f.id, title: f.question, note: `${f.topic}. ${f.answer}`, status: f.is_published ? { text: "Shown", tone: "on" } : { text: "Hidden", tone: "off" }, values: { ...f } }))} />
    </>
  );
}
