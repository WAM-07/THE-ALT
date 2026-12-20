"use client";
import { usePathname } from "next/navigation";

/** Pages that stand on their own, without ALTAR's header and footer: the project showcase (/project). */
export const standalone = (path) => path === "/project" || Boolean(path?.startsWith("/project/"));

/** ALTAR's header or footer, left out on standalone pages. */
export function SiteChrome({ children }) {
  return standalone(usePathname()) ? null : children;
}
