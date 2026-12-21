import { notFound } from "next/navigation";
import { PEOPLE, person } from "../people";
import Portfolio from "../Portfolio";

export const generateStaticParams = () => PEOPLE.map((p) => ({ person: p.id }));
export const dynamicParams = false;

export async function generateMetadata({ params }) {
  const p = person((await params).person);
  if (!p) return {};
  return {
    title: `${p.name} · ${p.role} · The ALT Ecosystem`,
    description: p.summary,
    openGraph: { title: `${p.name} · The ALT Ecosystem`, description: p.summary, type: "profile" },
  };
}

/** /project/team/<id>: one team member's portfolio, with a résumé that prints on one page. */
export default async function Page({ params }) {
  const p = person((await params).person);
  if (!p) notFound();
  return <Portfolio id={p.id} />;
}
