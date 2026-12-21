import { Big_Shoulders, Instrument_Serif, Inter_Tight, JetBrains_Mono, Newsreader, Space_Mono, UnifrakturMaguntia } from "next/font/google";

// The portfolio pages' type, loaded only here. None is preloaded: a browser fetches only the ones the chosen design
// uses. Big Shoulders, Instrument Serif and Space Mono: Poster. JetBrains Mono: Console. Inter Tight: Agency.
// UnifrakturMaguntia (the masthead) and Newsreader: Broadsheet. Store and Feed use the site's own type.
const shout = Big_Shoulders({ subsets: ["latin"], variable: "--font-shout", display: "swap", weight: "variable", adjustFontFallback: false, preload: false });
const serif = Instrument_Serif({ subsets: ["latin"], variable: "--font-serif-i", display: "swap", weight: "400", style: ["normal", "italic"], preload: false });
const mono = Space_Mono({ subsets: ["latin"], variable: "--font-mono-cv", display: "swap", weight: ["400", "700"], preload: false });
const code = JetBrains_Mono({ subsets: ["latin"], variable: "--font-code", display: "swap", preload: false });
const tight = Inter_Tight({ subsets: ["latin"], variable: "--font-tight", display: "swap", style: ["normal", "italic"], preload: false });
const black = UnifrakturMaguntia({ subsets: ["latin"], variable: "--font-black", display: "swap", weight: "400", preload: false });
const news = Newsreader({ subsets: ["latin"], variable: "--font-news", display: "swap", style: ["normal", "italic"], preload: false });

export default function TeamLayout({ children }) {
  return <div className={[shout, serif, mono, code, tight, black, news].map((f) => f.variable).join(" ")}>{children}</div>;
}
