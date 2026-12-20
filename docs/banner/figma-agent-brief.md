# Brief for a design agent: The ALT Ecosystem exhibition banner (Figma)

You are designing a printed exhibition banner in Figma, working through your Figma and design (codesign) tools.
Read this whole brief before you create anything. Everything you need is in this brief and in the asset kit
(`docs/banner/figma-kit/` in the repository https://github.com/WAM-07/THE-ALT). Do not invent facts, numbers,
logos or features. If something you need is missing, stop and ask the owner (Wamiq) rather than guessing.

---

## 1. What this is for

- **The project:** The ALT Ecosystem, a Final Year Project at COMSATS University Islamabad (2026).
- **Where it hangs:** at the department's project exhibition. It is read by recruiters, examiners and students
  walking past, from 1 to 5 metres away, often for less than five seconds.
- **The one job of the banner:** make a passer-by stop, understand the idea in one sentence, and **scan the QR
  code**. The QR code opens the project's website, which holds the team's CVs, the 3-minute film, the poster,
  links to the live apps and the source code. The banner does not need to explain everything; the website does that.

**Success means:** from 5 m you can read the title and see that the project is a personal-AI ecosystem. From 2 m
you understand the three platforms. From 1 m the QR code is the obvious next step.

## 2. Hard requirements (do not change these)

| Item | Requirement |
|---|---|
| Size | 2 x 3 ft (24 x 36 in, 61 x 91.4 cm), **portrait**. |
| Figma frame | **1728 x 2592 px**, named `Banner 24x36`. At 72 px per inch a PDF export is exactly 24 x 36 in. |
| Bleed | A second frame `Banner 24x36 + bleed`, **1800 x 2664 px**: the same design with the background extended 36 px (0.5 in) past every edge. |
| Safe area | Keep all text, logos and the QR code at least **72 px (1 in)** inside the trim edge. |
| QR codes | **Exactly one.** It opens `https://52-65-3-39.sslip.io/project`. |
| QR artwork | Import `figma-kit/qr-project.svg` as a vector. **Never redraw, regenerate, restyle or recolour it**: no rounded dots, no logo in the middle, no gradient, no rotation, no transparency, no effects. |
| QR size | At least **504 px (7 in, 17.8 cm)** square, including its white margin. Larger is better. The department's minimum is 10 cm. |
| QR background | The code sits on a **plain, solid white (#FFFFFF) area** at least 36 px wider than the code on every side. Nothing else touches that white area. |
| QR label | Directly beside or under the code, readable from 1.5 m: a heading such as **"Scan for the whole project"** and the list of what is inside (section 4). Also print the address `52-65-3-39.sslip.io/project` as text, as a fallback for people who can't scan. |
| Name | Always **"The ALT Ecosystem"**. Never "THE ALT", "The Alt" or "ALT Ecosystem" in the title. |
| Colour mode | Design in RGB with the colours below. Mention CMYK in the hand-off notes for the printer; don't convert inside Figma. |

## 3. The asset kit (`docs/banner/figma-kit/`)

| File | Use |
|---|---|
| `qr-project.svg` | The QR code (with its own white margin). Vector. Do not modify. |
| `logo-alt.svg` | ALT's mark: a hexagon with an "A" and a blue dot. It is the hub of the whole ecosystem. |
| `logo-alter.svg`, `logo-altar.svg`, `logo-altera.svg` | The three platforms' marks: a rounded square (ALTER), a ring (ALTAR) and signal arcs (ALTERA). Drawn with light strokes for a dark background. |
| `comsats.png` | The COMSATS University Islamabad seal. Show it whole, inside a white circle; never crop, recolour or redraw it. |
| `tech/*.svg` | Logos of the tools the project used (from Simple Icons; the marks belong to their owners). A few tools without a usable logo have a lettered tile; use those as given or leave those tools out. Never draw a company's logo from memory. |

`docs/banner/banner.svg` is a finished version made in code. Treat it as the minimum standard: do better, but keep
every fact the same.

## 4. The copy (use it word for word; you may shorten, but never add claims)

**Header:** COMSATS University Islamabad · Final Year Project · 2026

**Title:** The ALT Ecosystem

**One-line idea:** A personal AI that sounds like you, owns a verifiable identity on a blockchain, and lives across
three platforms.

**The hub:** ALT Core: One account. One AI identity. Everywhere.

**The three platforms** (each has its own colour, below):
- **ALTER**: Create, train and talk to your AI. (Flutter app)
- **ALTAR**: Own, rent or subscribe to an AI. (web marketplace)
- **ALTERA**: Where people and verified AIs meet. (social app)

**Three facts** (optional; use one, two or all three):
- **On-chain identity:** Every AI gets an AI Identity Token (ERC-721) on Polygon; ownership follows the token.
- **Personal, by consent:** Learns its owner's style only from what they add, with a personal adapter (QLoRA) per AI.
- **Measured ML:** Moderation in English and Roman Urdu (F1 0.889), semantic search, style match, anomaly alerts.

**Numbers you may use** (these are true; use no others): 18 modules · 4 apps · 300+ API routes · 340+ automated
tests · 2 smart contracts · 5 machine-learning models.

**Built with** (choose 12 to 16 logos from `tech/`; these are the most recognisable): Flutter, Next.js, Node.js,
TypeScript, PostgreSQL, three.js, Solidity, OpenZeppelin, Polygon, IPFS, Python, FastAPI, PyTorch, Hugging Face,
ONNX Runtime, Gemini, GitHub, AWS EC2, Claude Code.

**Team:** M. Soban · M. Tayyab · Wamiq Ejaz
**Supervisor:** Supervised by Sir Muzaffar Iqbal

**QR block:**
- Heading: "Scan for the whole project" (or "The whole project, one code.")
- What's inside: The team's CVs · The 3-minute project film · The poster · Live apps: ALTAR on the web, ALTER and
  ALTERA on Android · The source code on GitHub
- Address: 52-65-3-39.sslip.io/project

## 5. Visual direction

**Mood:** a dark, quiet sky with three bright worlds orbiting one solid core. Premium and calm, like a product
launch keynote, not a hackathon poster. One focal point at a time.

**Colours** (the website's "journey" theme; use only these):

| Role | Hex |
|---|---|
| Background (near-black) | `#06070B` |
| Raised surface (cards) | `#0E111B` |
| Hairlines | `#232940` |
| Text | `#EEF1F8` |
| Secondary text | `#A9B0C4` |
| Muted text | `#737B92` |
| ALT accent (hub) | `#5B86F0` |
| ALTER (blue) | `#2152D9`, highlight `#7FA2FF` |
| ALTAR (green) | `#128A50`, highlight `#3DDC84` |
| ALTERA (orange) | `#E8601A`, highlight `#FF8A4C` |
| On-chain / identity (violet) | `#A98BFF` |
| QR area | `#FFFFFF` with ink `#0D1530` |

**Type:** *Bricolage Grotesque* (ExtraBold 800, condensed width around 80) for the title and headings; *Figtree*
(400 to 700) for everything else. Both are Google Fonts available in Figma.

**Minimum sizes at print** (the frame is 72 px per inch, so 1 pt = 1 px):
- title: at least 150 px cap height (readable from 5 m);
- headings: at least 48 px;
- body text: at least 26 px;
- nothing smaller than 22 px, including logo captions.

**Motif:** ALT's hexagon at the centre, with ALTER, ALTAR and ALTERA as glowing spheres on tilted orbits around it,
joined to it by dotted streams in their colours. Soft radial glows in the platform colours on the dark background;
a light scatter of tiny stars. Depth comes from glow and scale, not from drop shadows.

**Suggested layout** (top to bottom; you may improve it):

| Height | Zone |
|---|---|
| 0 to 6% | header: COMSATS seal and university line on the left, ALT mark on the right |
| 6 to 28% | title (two lines) and the one-line idea |
| 28 to 52% | the orbit graphic: ALT Core in the middle, the three platforms with their one-liners |
| 52 to 60% | three fact cards, or the numbers row |
| 60 to 68% | "Built with": logos in a tidy grid, captions underneath |
| 68 to 70% | team names on the left, supervisor on the right |
| 70 to 100% | the white QR block: the large code on one side, the heading, what's inside and the address on the other |

## 6. Do not

- Use AI-generated pictures of people, robots, brains, glowing circuit boards or "digital faces". Nothing in this
  project needs them; they make it look generic.
- Invent UI screenshots, numbers, features, partner logos or quotes.
- Recolour, stretch, crop or outline third-party logos (a single-colour white version is fine where the kit gives a
  black mark).
- Put anything (pattern, gradient, text, logo) on the QR code or its white margin.
- Fill every gap. Empty dark space is part of the design.
- Use more than two typefaces, or text over busy glows where it loses contrast.
- Hide the platform names: ALTER, ALTAR and ALTERA must be easy to tell apart.

## 7. How to work

1. **Set up:** create the two frames; colour and text styles (or variables) from section 5; import the kit.
2. **Three thumbnails first:** three different layouts at small size, each with the QR block and the title in place.
   Show them to the owner and continue with the chosen one. If you can't ask, pick the one with the clearest path
   from title to orbit to QR code, and say why.
3. **Build** the chosen layout at full size. Name every layer and group meaningfully (`Header`, `Title`, `Orbit /
   ALTER`, `QR block`…) so a person can edit it afterwards. Keep all text live (not outlined) in Figma.
4. **Review it against the checklist below**, fix what fails, then build the bleed frame from the final design.
5. **Export:**
   - `banner-24x36.pdf`, vector, from the trim frame (fonts outlined in the PDF if your export allows it);
   - `banner-24x36-bleed.pdf` from the bleed frame;
   - `banner-preview.png` at 1x.

## 8. Checklist before hand-off

- [ ] Exactly one QR code, the unmodified `qr-project.svg`, at least 504 x 504 px, on solid white with clear space.
- [ ] Scanned the QR code from the exported PNG on a screen, with a phone camera, and it opens
      `https://52-65-3-39.sslip.io/project`.
- [ ] The QR code is labelled, and the address is printed as text.
- [ ] "The ALT Ecosystem" is spelled correctly everywhere; the team and supervisor names are exactly as in section 4.
- [ ] Every fact and number on the banner appears in section 4.
- [ ] Nothing important is closer than 72 px to the trim edge; the bleed frame's background covers the full 1800 x 2664.
- [ ] No text is smaller than 22 px; the title is readable when the preview is shrunk to 10% (a 5 m test).
- [ ] Logos come only from the kit and are not distorted.
- [ ] The PDFs open at exactly 24 x 36 in and 25 x 37 in.

**Tell the owner when you hand off:** print one A3 or full-size proof and scan it with two or three different
phones before the final print (the department requires this). The QR code points at the beta server's address; if
the website moves to another domain, the code must be regenerated (`node docs/banner/make-banner.mjs --base
https://new.domain` rewrites `qr-project.svg`).
