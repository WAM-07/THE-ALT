import "./globals.css";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PolicyBanner from "../components/PolicyBanner";
import { Celebrations } from "../components/motion";
import SkillsFX from "../components/skills/SkillsFX";
import { SiteChrome } from "../components/SiteChrome";
import { AuthProvider } from "../contexts/AuthContext";
import { AIProvider } from "../contexts/AIContext";
import { RegionProvider } from "../contexts/RegionContext";
import { ModalProvider } from "../contexts/ModalContext";
import { WishlistProvider } from "../contexts/WishlistContext";
import { ThemeProvider } from "../contexts/ThemeContext";
import { DesignProvider } from "../contexts/DesignContext";

// The width axis lets the Skills design set headings condensed (globals.css, "designs").
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap", axes: ["opsz", "wdth"] });
const body = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" });

export const metadata = {
  title: "ALTAR · The marketplace for verified AIs",
  description: "Own, rent or subscribe to verified personal AIs. Every one carries an AI Identity Token. Part of The ALT Ecosystem.",
};

// Themes other than the default (see ThemeContext). Older saved choices that no longer exist are ignored.
const THEME_SCRIPT = `try{var t=localStorage.getItem("altar_theme");if(["night","forest","original"].indexOf(t)>-1)document.documentElement.dataset.theme=t}catch(e){}`;

// The design (see DesignContext): always set, the newest when nothing was chosen.
const DESIGN_SCRIPT = `(function(){var d=document.documentElement,s=null;try{s=localStorage.getItem("altar_design")}catch(e){}d.dataset.design=["original","motion","calm","skills"].indexOf(s)>-1?s:"skills"})()`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        {/* Apply the saved theme (key "altar_theme") before the first paint. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {/* And the saved design (key "altar_design"). */}
        <script dangerouslySetInnerHTML={{ __html: DESIGN_SCRIPT }} />
      </head>
      <body suppressHydrationWarning className="font-sans bg-canvas text-ink antialiased">
        <ThemeProvider>
          <DesignProvider>
          <RegionProvider>
            <ModalProvider>
              <AuthProvider>
                <AIProvider>
                  <WishlistProvider>
                    <div className="flex min-h-screen flex-col">
                      <SiteChrome>
                        <Header />
                      </SiteChrome>
                      <PolicyBanner />
                      <main className="flex-1">{children}</main>
                      <SiteChrome>
                        <Footer />
                      </SiteChrome>
                    </div>
                    <Celebrations />
                    <SkillsFX />
                  </WishlistProvider>
                </AIProvider>
              </AuthProvider>
            </ModalProvider>
          </RegionProvider>
          </DesignProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
