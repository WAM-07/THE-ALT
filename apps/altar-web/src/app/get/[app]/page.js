import { notFound } from "next/navigation";
import { APPS, ORDER } from "./apps";
import AppDownload from "./AppDownload";

export const generateStaticParams = () => ORDER.map((app) => ({ app }));
export const dynamicParams = false;

export async function generateMetadata({ params }) {
  const app = APPS[(await params).app];
  if (!app) return {};
  return {
    title: `Get ${app.name} for Android · The ALT Ecosystem`,
    description: `${app.name}: ${app.intro}`,
  };
}

/** /get/alter and /get/altera: what the app does, and its newest build to download, by button or QR code. */
export default async function Page({ params }) {
  const { app } = await params;
  if (!APPS[app]) notFound();
  return <AppDownload app={app} />;
}
