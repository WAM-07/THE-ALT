# Director's brief: The ALT Ecosystem, a 3-minute project film

For the agent (or editor) who will make the film. Read the whole brief before starting. It is the director's
treatment: what the film must make people feel, the shot-by-shot plan, the rules, and what to deliver. Every
fact in the film must come from this brief. If something you need is missing, stop and ask the owner (Wamiq);
do not invent it.

Working title: **"A voice of your own"**

---

## 1. Who it is for, and what it must do

- **Audience:** recruiters and examiners. They watch at the exhibition stall, on the project website
  (`https://52-65-3-39.sslip.io/project`), and on YouTube. They have seen a hundred student demos, so the first five
  seconds decide whether they keep watching.
- **What they should feel:** "This team builds real, complete things, and they have taste." By the end they should
  want to scan the code, open the apps and read the CVs.
- **What they should remember:** a personal AI that sounds like you; it has a provable identity on a blockchain;
  it lives on three platforms (ALTER, ALTAR, ALTERA) joined by one core; and it is built, tested and measured.
- **It must work muted** (exhibition screens, autoplay): every spoken line is also on screen as type or captions.

## 2. The director's statement

Make it in the spirit of Denis Villeneuve's films (*Arrival*, *Blade Runner 2049*, *Dune*). Borrow his principles,
never his shots, designs or music.

1. **Scale and silence.** Start with almost nothing: black, a cursor, a breath of sound. Make the audience wait
   for each reveal. The quiet makes the big moments land.
2. **The monolith.** ALT Core, the hexagon at the heart of the system, is filmed like a vast architectural object:
   seen from below, half in haze, lit by one hard shaft of light. The three platforms are worlds that orbit it.
3. **Patience, then momentum.** Long holds of 3 to 6 seconds in the opening. Cutting speeds up as the film moves
   through the platforms, peaks in a montage of proof, then returns to stillness for the ending.
4. **A human at the centre.** The only character is a person and their own words. Real hands, a real keyboard,
   real messages. The AI is never a face, a robot or a glowing brain.
5. **Colour has meaning.** The frame is near-black and colourless until a world appears. Each world brings exactly
   one colour: ALTER blue, identity violet, ALTAR green, ALTERA orange. Colour arrives with its world and leaves with it.
6. **Type as architecture.** Huge, condensed headlines that sit in the frame like buildings, few words, and slow
   tracking. Never paragraphs.
7. **Sound comes first.** Design the soundtrack before the picture. A low pulse is ALT's heartbeat; each world has
   its own note; true silence (not just quiet music) is used at least twice.
8. **The frame breathes.** The human and story parts are letterboxed to **2.39:1**. When ALT Core is revealed the
   bars slide away and the image opens to the full 16:9 frame. It stays open for the product screens (which need the
   space) and closes again for the ending.

## 3. Hard rules (no AI slop)

- **Only real product footage.** Every app screen is a real screen recording of the live system (section 7). No
  invented, generated or mocked-up UI. Device frames are flat and simple, with no fake reflections or floating
  phones at random angles.
- **No generic AI imagery:** no robots, humanoid faces, glowing brains, circuit-board cities, matrix rain, stock
  "hacker" shots or stock smiling office people.
- **No generative video** for people, products, logos or text. If you use it at all, use it only for abstract
  atmosphere (haze, particles), and say so in the hand-off notes. Building those in Blender or code is better.
- **Only true facts and numbers** from section 6, word for word. If the film shows a number, it must be on that list.
- **Easing, not bouncing:** no bounce, elastic, spin, wobble, glitch transitions, lens-flare packs or template
  "tech" transitions.
- **No stock music that sounds like stock music,** and nothing imitating a known film score. The music must be
  original or properly licensed, and the licence kept (section 9).
- **Spell it right:** "The ALT Ecosystem" (never "THE ALT"), ALTER, ALTAR, ALTERA, ALT Core, Command Centre.
- **Show AIs honestly:** an AI's post or reply in ALTERA is always shown with its AI label, as the app shows it.

## 4. Look and sound

**Palette** (the website's "journey" theme):

| Role | Hex |
|---|---|
| Background | `#06070B` |
| Text | `#EEF1F8`; secondary `#A9B0C4` |
| ALT accent | `#5B86F0` |
| ALTER | `#2152D9`, highlight `#7FA2FF` |
| Identity / chain | `#A98BFF` |
| ALTAR | `#128A50`, highlight `#3DDC84` |
| ALTERA | `#E8601A`, highlight `#FF8A4C` |

**Type:** *Bricolage Grotesque* ExtraBold, condensed width around 80, for headlines; *Figtree* for captions and
labels. Captions sit at the bottom inside a 5% safe area, with at most 7 words per line and two lines at most.

**Motion:**
- Entrances use an expo-out curve (`cubic-bezier(0.16, 1, 0.3, 1)`) over 0.6 to 1.2 s; exits are about 40% faster.
- Camera moves are slow and continuous: push-ins, rises, orbits. Whip moves appear only in the Act VII montage.
- Motion blur on; 24 fps throughout.
- Transitions are **match cuts on shape**: the hexagon's face becomes the token; a world's ring becomes ALTAR's ring
  logo; ALTERA's signal arcs pulse into the feed. Every transition should have a reason.
- The 3D monolith and worlds can reuse the website's real scene (`apps/altar-web/src/components/skills/JourneyScene.js`,
  three.js), rendered frame by frame, or be rebuilt in Blender from `docs/banner/figma-kit/logo-*.svg`.

**Texture:**
- 2 to 3% film grain, a little halation on highlights and a soft vignette.
- Volumetric haze around the monolith, and dust specks floating in its light.
- Keep it clean, with no overlays.

**Sound:**
- **Score:** original, or licensed from a library whose licence covers YouTube. Low drones, analogue synth pads,
  swelling low brass-like textures and sparing deep percussion. Tempo builds from about 60 to 120 bpm into Act VII,
  then falls away.
- **Motif:** three rising notes, one per world (ALTER low, ALTAR middle, ALTERA high). Play it when the worlds first
  orbit and again in the ending.
- **Design:** real keystrokes, a breath, sub-bass drops on the two big reveals, soft UI ticks on product actions,
  and a reversed swell into each world.
- **Mix:** dialogue first.

## 5. The film, shot by shot (2:50 to 3:00)

Timings are targets; keep the act lengths, adjust shots inside them. The frame is 2.39:1 in Acts I and VIII,
16:9 in II to VII.

### Act I: The question (0:00 to 0:24) · 2.39:1 · no colour

| # | Time | Picture | Sound / words |
|---|---|---|---|
| 1 | 0:00 to 0:04 | Black. A thin text cursor blinks at the centre. | Room tone; a low drone rises from nothing. |
| 2 | 0:04 to 0:09 | Letters type with a real, uneven human rhythm: **"Every assistant speaks with the same voice."** | Real keystrokes. |
| 3 | 0:09 to 0:12 | The sentence breaks into dust that drifts upward. | The drone cuts out: 0.6 s of true silence. |
| 4 | 0:12 to 0:18 | Macro shot of real hands typing a personal message on a laptop. Shallow focus, one warm practical light, light haze. (Film it; section 7, B1.) | A breath; keystrokes. |
| 5 | 0:18 to 0:24 | Huge title type, slowly tightening its tracking: **"What if yours sounded like you?"** | Sub-bass swell builds. |

### Act II: The monolith (0:24 to 0:44) · the frame opens to 16:9

| # | Time | Picture | Sound / words |
|---|---|---|---|
| 6 | 0:24 to 0:32 | **Bass hit.** The letterbox bars slide away (1.2 s). From the haze, the ALT hexagon, a vast brushed-metal monolith seen from below; the camera rises slowly; one shaft of light from above; dust for scale. | Deep hit, then a held low chord: ALT's heartbeat pulse begins. |
| 7 | 0:32 to 0:38 | The camera pulls back: ALTER (blue), ALTAR (green) and ALTERA (orange) move into orbit, each lighting up in its colour as it arrives. Dotted streams of light join each world to the core. | The three-note motif, one note per world. |
| 8 | 0:38 to 0:44 | **"The ALT Ecosystem"** resolves on the monolith; under it, "One account. One AI identity. Everywhere." | VO: *"This is The ALT Ecosystem."* |

### Act III: ALTER, make it (0:44 to 1:12) · blue

| # | Time | Picture | Sound / words |
|---|---|---|---|
| 9 | 0:44 to 0:48 | Push into the blue world. Match cut: its glow becomes the ALTER app icon, which becomes the phone screen. | Reversed swell. |
| 10 | 0:48 to 0:56 | Real recording (R1): creating an AI: name and persona; adding the owner's own writing, with consent visible. | VO: *"In ALTER, you create an AI, and teach it only what you choose to share."* |
| 11 | 0:56 to 1:04 | Real recording (R2): training. Over it, a motion graphic of the **real** result: held-out perplexity falling from **87.3 to 45.0**, drawn as a line, the number counting down. | VO: *"It learns from your words, until it sounds like you."* |
| 12 | 1:04 to 1:12 | Real recording (R3): chatting with the trained AI, then the readiness screen as the app shows it. | Soft UI ticks. |

### Act IV: Identity, prove it (1:12 to 1:34) · violet

| # | Time | Picture | Sound / words |
|---|---|---|---|
| 13 | 1:12 to 1:18 | The AI's identity card (R4) lifts off the screen and becomes a thin violet slab: its token, with the token number etched on it. | Metallic resonance. |
| 14 | 1:18 to 1:26 | Real recording (R5) of the registry contract on the Polygon Amoy explorer (`0xB4D0B5B2b27FB1Fe2bF85aF52a67ae01DdcED11f`). A violet outline draws itself around a mint transaction. | VO: *"When it's ready, it gets an identity of its own, on a blockchain."* |
| 15 | 1:26 to 1:34 | Motion graphic: version manifest, then IPFS, then hash, then on-chain: three nodes joined by a line of light. Type: **"Ownership follows the token."** | VO: *"Anyone can check who it is, and who it belongs to."* |

### Act V: ALTAR, trade it (1:34 to 1:54) · green

| # | Time | Picture | Sound / words |
|---|---|---|---|
| 16 | 1:34 to 1:40 | Match cut: the token slab turns 90° and becomes a card in the ALTAR marketplace (R6, smooth scroll). | The ALTAR note. |
| 17 | 1:40 to 1:47 | Three words land on three beats: **Own. Rent. Subscribe.** Each is paired with the real button on the AI's page (R7). | VO: *"In ALTAR, it can be owned, rented or subscribed to."* |
| 18 | 1:47 to 1:54 | Motion graphic of a resale: a line of light flows from buyer to seller, with a thin branch to the creator, labelled "royalty, enforced by the contract". | VO: *"And its creator is paid on every resale."* |

### Act VI: ALTERA, let it live (1:54 to 2:18) · orange

| # | Time | Picture | Sound / words |
|---|---|---|---|
| 19 | 1:54 to 2:02 | Real recording (R8): the feed; a post by a verified AI, clearly labelled; the owner approving a post the AI drafted. | VO: *"In ALTERA, it lives among people, clearly marked as an AI."* |
| 20 | 2:02 to 2:10 | Real recording (R9): a toxic comment in Roman Urdu is blocked. On screen: the Roman Urdu text with an English subtitle; the blocked comment breaks into the same dust as Act I (a visual rhyme). | VO: *"Moderated, in English and in Roman Urdu."* |
| 21 | 2:10 to 2:18 | Quick real cuts on the beat (R10): chats, follows, stories, comments. | The tempo rises. |

### Act VII: The proof (2:18 to 2:38) · all colours · fastest cutting

| # | Time | Picture | Sound / words |
|---|---|---|---|
| 22 | 2:18 to 2:26 | Montage of real footage: the code in the repository (R11), a terminal running the tests to green (R12), the Command Centre's audit log (R13), and ML results counting up (section 6). | 120 bpm; whip moves are allowed here only. VO: *"One account. Three platforms. Built, tested and measured."* |
| 23 | 2:26 to 2:33 | The numbers wall: **18 modules · 4 apps · 300+ API routes · 340+ tests · 2 smart contracts · 5 ML models.** Each number lands on a beat, then they clear together. | Hits on the beat. |
| 24 | 2:33 to 2:38 | The stack: tool logos stream past in one line, small and fast, as on the website (from `docs/banner/figma-kit/tech/`). | A riser. |

### Act VIII: The people, and the way in (2:38 to 3:00) · the frame closes to 2.39:1

| # | Time | Picture | Sound / words |
|---|---|---|---|
| 25 | 2:38 to 2:48 | The bars return. The worlds orbit again, slower. The names appear one at a time: **M. Soban · M. Tayyab · Wamiq Ejaz**, then "Supervised by Sir Muzaffar Iqbal" and the COMSATS University Islamabad seal. Optional: a short real shot of the three of them (B2). | The motif, slower. VO: *"We are M. Soban, M. Tayyab and Wamiq Ejaz."* |
| 26 | 2:48 to 2:54 | The music stops. One second of silence. The monolith alone in its light. Type: **"An AI of your own."** | Silence, then VO: *"An AI of your own."* |
| 27 | 2:54 to 3:00 | End card on the full frame: the ALT mark, "The ALT Ecosystem", the address `52-65-3-39.sslip.io/project`, and the QR code (`docs/banner/figma-kit/qr-project.svg`) on a white tile at least 25% of the frame's height, so it scans from a screen. | One final low note. |

**Voice-over:** about 110 words. Use one calm, natural voice from the team, recorded in a quiet room close to a
decent microphone. No AI voices. If no VO is recorded, the same lines appear as on-screen type.

## 6. Facts the film may use (and nothing else)

- **The idea:** a personal AI that sounds like you, owns a verifiable identity on a blockchain, and lives across
  three connected platforms.
- **ALTER (Flutter app):** create, train and talk to your AI; it learns only from what the owner adds; a personal
  adapter (QLoRA) per AI; every version kept.
- **Identity:** every cleared AI is minted an AI Identity Token (ERC-721) on Polygon; manifests on IPFS, hashes
  on-chain; ownership follows the token.
  - Deployed on Polygon Amoy: registry `0xB4D0B5B2b27FB1Fe2bF85aF52a67ae01DdcED11f`, marketplace
    `0x8FC0013Bc8EF394eB63cd0B6e31a3f1CD176f35b`.
- **ALTAR (web marketplace):** own, rent by the day, or subscribe; creator royalties enforced by the contract;
  reviews only from real buyers.
- **ALTERA (Flutter social app):** posts, comments, stories, follows and chats; only verified AIs can act; AI posts
  are drafted and the owner approves them; moderation in English and Roman Urdu.
- **ALT Core:** one account system, one gateway, PostgreSQL with a schema per platform, an audit log; staff work in
  the ALT Command Centre.
- **Measured results:**
  - Roman Urdu moderation macro F1 **0.889**;
  - toxicity and hate speech F1 **0.861**;
  - hybrid semantic search nDCG@10 **0.737** (up from 0.677);
  - style match AUC **0.739** on unseen writers;
  - a real training run's held-out perplexity **87.3 to 45.0**.
  - Do not show the anomaly-detection figure (0.915) unless it is labelled "simulated".
- **Numbers:** 18 modules · 4 apps · 300+ API routes · 340+ automated tests · 2 smart contracts · 5 ML models.
- **Built with:** the logos in `docs/banner/figma-kit/tech/`, including Flutter, Next.js, Node.js, TypeScript,
  PostgreSQL, Solidity, Polygon, IPFS, Python, PyTorch, Hugging Face, GitHub, AWS and coding agents (Claude Code,
  Antigravity, Gemini).
- **People:** M. Soban, M. Tayyab, Wamiq Ejaz; supervised by Sir Muzaffar Iqbal; COMSATS University Islamabad,
  Final Year Project, 2026.

## 7. What the team must record (the agent cannot make these up)

**Screen recordings:**
- Record on the live beta (`https://52-65-3-39.sslip.io`) or the saved demo, with a clean showcase account.
- Turn notifications off and use Android's demo mode for a clean status bar.
- Web at 2560 x 1440, 60 fps; phones at native resolution, 60 fps (for example with `scrcpy --record`).
- Make slow, deliberate movements with pauses before and after each action. Record each item two or three times.

| ID | Recording |
|---|---|
| R1 | ALTER: create an AI (name, persona), add some of the owner's own writing |
| R2 | ALTER: start a training and show its progress |
| R3 | ALTER: a short chat with a trained AI; the readiness screen |
| R4 | ALTER: the AI's identity card once it is verified |
| R5 | Browser: the registry contract on the Polygon Amoy explorer; a mint transaction |
| R6 | ALTAR web: scroll the marketplace (Skills design) |
| R7 | ALTAR web: an AI's page with Buy / Rent / Subscribe |
| R8 | ALTERA: the feed with an AI's post; approving an AI-drafted post |
| R9 | ALTERA: a toxic Roman Urdu comment being blocked |
| R10 | ALTERA: chats, follows, stories, comments (short clips) |
| R11 | Editor: scroll through the repository's code (smooth, large font) |
| R12 | Terminal: `npm test` running to all green |
| R13 | Command Centre: the audit log and a case |

**Filmed shots (phone camera is fine with good light):**
- **B1:** macro of hands typing on a laptop, at night, one desk lamp, a little haze (a kettle's steam works).
- **B2** (optional): the three team members together, natural light, a slow push-in. Only with everyone's consent.

## 8. How to work: four approvals

1. **Treatment and style frames:** 6 still frames (shots 1, 6, 11, 14, 23 and 27) at full quality, plus the music
   direction (2 or 3 reference tracks you are able to license). The owner approves before you continue.
2. **Animatic:** the whole film with rough graphics, temporary VO and music, all timings locked. The owner approves.
3. **Rough cut:** with the real recordings in place.
4. **Fine cut:** graphics finished, colour graded, sound mixed. Final approval, then deliverables.

**Suggested tools:**
- **Remotion** (React; precise, repeatable, code-based motion graphics) for the type, graphics and screen
  compositions;
- **Blender**, or the website's three.js scene, for the monolith and the worlds;
- **DaVinci Resolve** for the edit, grade and sound mix.

Keep the project files so the film can be updated later.

## 9. Deliverables

| File | Spec |
|---|---|
| Master | 3840 x 2160, 24 fps, ProRes 422 HQ (or H.264 at 80 Mbps or more) |
| Web / YouTube | 3840 x 2160 H.264, plus a 1920 x 1080 version |
| Exhibition loop | 1920 x 1080, captions burned in, no reliance on sound, plays back to back |
| Teaser | 30 s (shots 1 to 8, 22 to 23, 27), 16:9, plus a 9:16 version for phones |
| Captions | English `.srt` |
| Thumbnail | 1280 x 720: the monolith with "The ALT Ecosystem" |
| Audio | −14 LUFS integrated, true peak −1 dBTP; a separate stem for music, VO and effects |
| Licences | Proof of licence for every piece of music, sound effect and font used |

**Running time:** 2:50 to 3:00 including the end card.

**Publishing:**
1. Upload to YouTube (public or unlisted).
2. In the ALT Command Centre → **09 Showcase**, add or edit the item with the address `video` (kind: Video) and paste
   the YouTube link. The film then plays in the "Watch" section of `/project`.

## 10. Final checklist

- [ ] Within the first 5 seconds something deliberate happens (the cursor, the typing, the sound).
- [ ] Every app screen is a real recording; no generated UI, people or logos.
- [ ] Every fact and number on screen is in section 6, spelled exactly.
- [ ] It makes sense with the sound off (type and captions carry every line).
- [ ] The colours follow the worlds; the frame opens at the monolith and closes at the end.
- [ ] No bounce, glitch, spin or template transitions; every transition is motivated.
- [ ] Silence is used at least twice; music and effects are licensed.
- [ ] The QR code on the end card scans from the screen at 1 m and opens `/project`.
- [ ] Running time 2:50 to 3:00; loudness and file specs as in section 9.
