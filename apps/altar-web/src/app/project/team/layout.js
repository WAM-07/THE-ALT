import { Big_Shoulders, Instrument_Serif, Space_Mono } from "next/font/google";

// The portfolio pages' type, loaded only here: Big Shoulders (tall, condensed poster capitals) for the shouting
// headlines, Instrument Serif italic for the word that answers them, Space Mono for labels and numbers.
const shout = Big_Shoulders({ subsets: ["latin"], variable: "--font-shout", display: "swap", weight: "variable", adjustFontFallback: false });
const serif = Instrument_Serif({ subsets: ["latin"], variable: "--font-serif-i", display: "swap", weight: "400", style: ["normal", "italic"] });
const mono = Space_Mono({ subsets: ["latin"], variable: "--font-mono-cv", display: "swap", weight: ["400", "700"] });

export default function TeamLayout({ children }) {
  return <div className={`${shout.variable} ${serif.variable} ${mono.variable}`}>{children}</div>;
}
