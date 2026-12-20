// The project showcase: The ALT Ecosystem at a glance for recruiters and visitors (what the banner's QR code
// opens), and one page per item (/project/<slug>): a CV, the film, the poster. It stands on its own, without ALTAR's header and footer (SiteChrome).
export const metadata = {
  title: "The ALT Ecosystem · Final Year Project, COMSATS University Islamabad",
  description:
    "A personal AI that sounds like you, owns a verifiable identity on a blockchain, and lives across three connected platforms: ALTER, ALTAR and ALTERA. Meet the team, watch the film, try the apps.",
  openGraph: {
    title: "The ALT Ecosystem",
    description: "A personal AI that sounds like you, with a verifiable identity on-chain, across three connected platforms.",
    type: "website",
  },
};

export default function ProjectLayout({ children }) {
  return children;
}
