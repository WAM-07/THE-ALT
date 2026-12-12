import { Fraunces } from "next/font/google";

// The download pages for ALTER and ALTERA. ALTER's page sets its headings in Fraunces, the serif the app itself
// uses in its Sapphire theme; it loads only here.
const serif = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap", style: ["normal", "italic"] });

export default function GetLayout({ children }) {
  return <div className={serif.variable}>{children}</div>;
}
