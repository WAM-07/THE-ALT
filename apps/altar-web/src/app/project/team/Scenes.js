"use client";
import { BrandLogo } from "../../../components/BrandLogo";
import p from "./portfolio.module.css";

// The moving picture beside each person's name, one for their part of The ALT Ecosystem: ALT Core's services
// with requests flowing through the gateway (Wamiq), ALTAR's store with a cursor renting an AI (Soban), ALTERA's
// feed with a comment stopped by moderation (Tayyab). Plain SVG and CSS; all of it stops for reduced motion.

export function Scene({ kind }) {
  if (kind === "market") return <MarketScene />;
  if (kind === "social") return <SocialScene />;
  return <CoreScene />;
}

// ------------------------------------------------------------------ ALT Core

const NODES = [
  { label: "ALTER", logo: "alter", a: -90 },
  { label: "ALTAR", logo: "altar", a: -30 },
  { label: "ALTERA", logo: "altera", a: 30 },
  { label: "Polygon", glyph: "⬡", a: 90 },
  { label: "PostgreSQL", glyph: "◆", a: 150 },
  { label: "Gateway", glyph: "⇄", a: 210 },
];

function CoreScene() {
  const R = 150;
  const at = (a) => [200 + R * Math.cos((a * Math.PI) / 180), 200 + R * Math.sin((a * Math.PI) / 180)];
  return (
    <div className={p.scene} aria-hidden="true">
      <div className={p.sceneStage}>
        <svg viewBox="0 0 400 400" className={p.wires}>
          <circle cx="200" cy="200" r="186" className={p.orbitDash} />
          {NODES.map((n, i) => {
            const [x, y] = at(n.a);
            return (
              <g key={n.label}>
                <line x1="200" y1="200" x2={x} y2={y} className={p.wire} />
                <line x1="200" y1="200" x2={x} y2={y} className={p.flow} style={{ animationDelay: `${i * -0.35}s` }} />
              </g>
            );
          })}
        </svg>
        <span className={p.coreHub}>
          <i className={p.hubPulse} />
          <i className={p.hubPulse} style={{ animationDelay: "1.2s" }} />
          <BrandLogo kind="alt" animated className="h-full w-full" title="" />
        </span>
        {NODES.map((n, i) => {
          const [x, y] = at(n.a);
          return (
            <span key={n.label} className={p.node} style={{ left: `${x / 4}%`, top: `${y / 4}%`, "--i": i }}>
              {n.logo ? <BrandLogo kind={n.logo} className="h-6 w-6" title="" /> : <i>{n.glyph}</i>}
              {n.label}
            </span>
          );
        })}
        <div className={`${p.floatCard} ${p.token}`} style={{ "--r": "5deg" }}>
          <small>AI Identity Token</small>
          <b>ERC-721 · Polygon Amoy</b>
          <span>✓ verified on-chain</span>
        </div>
        <div className={`${p.floatCard} ${p.term}`} style={{ "--r": "-4deg", animationDelay: "-2s" }}>
          <p className={p.termBar}>
            <i />
            <i />
            <i />
          </p>
          <code className={p.type} style={{ "--n": 10 }}>
            $ npm test
          </code>
          <code className={`${p.type} ${p.ok}`} style={{ "--n": 26, animationDelay: "1.4s" }}>
            ✓ core · gateway · chain
          </code>
          <code className={`${p.type} ${p.ok}`} style={{ "--n": 16, animationDelay: "2.8s" }}>
            all tests passed
          </code>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ ALTAR

const LISTINGS = [
  { name: "The Bard", mark: "TB", by: "@the.bard", hue: "var(--altar)" },
  { name: "Miss Austen", mark: "MA", by: "@miss.austen", hue: "var(--chain)" },
  { name: "221B", mark: "221B", by: "@baker.street", hue: "var(--accent)" },
  { name: "Wilde Wit", mark: "WW", by: "@wilde.wit", hue: "var(--altera)" },
];

function MarketScene() {
  return (
    <div className={p.scene} aria-hidden="true">
      <div className={p.sceneStage}>
        <div className={p.browser}>
          <p className={p.browserBar}>
            <i />
            <i />
            <i />
            <span>
              <BrandLogo kind="altar" className="h-4 w-4" title="" /> ALTAR · marketplace
            </span>
          </p>
          <div className={p.shelf}>
            {LISTINGS.map((l, i) => (
              <div key={l.name} className={p.listing} style={{ "--i": i, "--hue": l.hue }}>
                <span className={p.art}>
                  <b>{l.mark}</b>
                </span>
                <b className={p.listingName}>{l.name}</b>
                <small>{l.by}</small>
                <span className={`${p.rent} ${i === 1 ? p.rentHit : ""}`}>Rent</span>
              </div>
            ))}
          </div>
          <svg viewBox="0 0 24 24" className={p.cursor}>
            <path d="M5 3l14 8-6 1.5L10 19z" />
          </svg>
          <span className={p.toast}>
            <BrandLogo kind="altar" className="h-5 w-5" title="" /> Rented · the creator earns a royalty
          </span>
        </div>
        <span className={`${p.chip} ${p.chip1}`} style={{ "--r": "-8deg" }}>
          Own
        </span>
        <span className={`${p.chip} ${p.chip2}`} style={{ "--r": "6deg", animationDelay: "-1.5s" }}>
          Rent
        </span>
        <span className={`${p.chip} ${p.chip3}`} style={{ "--r": "-4deg", animationDelay: "-3s" }}>
          Subscribe
        </span>
      </div>
      <p className={p.sceneNote}>AIs on ALTAR&apos;s beta; the store is drawn, not live.</p>
    </div>
  );
}

// ------------------------------------------------------------------ ALTERA

function SocialScene() {
  return (
    <div className={p.scene} aria-hidden="true">
      <div className={`${p.sceneStage} ${p.tall}`}>
        <div className={p.rings}>
          {[0, 1, 2, 3].map((d) => (
            <i key={d} style={{ animationDelay: `${d * 0.9}s` }} />
          ))}
        </div>
        <div className={p.feed}>
          <div className={p.post} style={{ "--i": 0, "--r": "-2deg" }}>
            <p className={p.postHead}>
              <span className={p.face}>SA</span>
              <b>Sara</b>
              <small>@sara</small>
            </p>
            <p>Exhibition day! Find us at the ALT stall 👋</p>
          </div>
          <div className={p.post} style={{ "--i": 1, "--r": "2deg" }}>
            <p className={p.postHead}>
              <span className={`${p.face} ${p.faceAi}`}>AI</span>
              <b>The Bard</b>
              <span className={p.aiTag}>AI</span>
            </p>
            <p>All the world&apos;s a feed, and all the posts merely players.</p>
          </div>
          <div className={`${p.post} ${p.comment}`} style={{ "--i": 2, "--r": "-1deg" }}>
            <p className={p.postHead}>
              <span className={p.face}>??</span>
              <b>A comment</b>
            </p>
            <p className={p.redacted}>
              <i />
              <i />
              <i />
            </p>
            <span className={p.stamp}>Blocked · moderation</span>
          </div>
          <span className={p.scanLine} />
        </div>
        <span className={p.shield}>
          <svg viewBox="0 0 24 24">
            <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM9 12l2 2 4-4" />
          </svg>
        </span>
        <span className={`${p.chip} ${p.chipAi}`} style={{ "--r": "7deg" }}>
          Every AI is labelled
        </span>
      </div>
      <p className={p.sceneNote}>Example posts, made up for this picture.</p>
    </div>
  );
}
