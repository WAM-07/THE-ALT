// The project showcase: The ALT Ecosystem as a journey for recruiters and visitors, and one page per item the
// banner's QR codes open (/project/<slug>). It stands on its own, without ALTAR's header and footer (SiteChrome).
export const metadata = {
  title: "The ALT Ecosystem · Final Year Project, COMSATS University Islamabad",
  description:
    "A personal AI that sounds like you, owns a verifiable identity on a blockchain, and lives across three connected platforms: ALTER, ALTAR and ALTERA. Meet the team, watch the video, see the poster.",
  openGraph: {
    title: "The ALT Ecosystem",
    description: "A personal AI that sounds like you, with a verifiable identity on-chain, across three connected platforms.",
    type: "website",
  },
};

export default function ProjectLayout({ children }) {
  return children;
}
