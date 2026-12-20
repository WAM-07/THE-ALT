# Director's brief: The ALT Ecosystem, a 3-minute project film

For the agent (or editor) who will make the film. Read the whole brief before starting. It is the director's
treatment: what the film must make people feel, the shot-by-shot plan, the rules, and what to deliver. Every
fact in the film must come from this brief. If something you need is missing, stop and ask the owner (Wamiq);
do not invent it.

Working title: **"A voice of your own"**

---

## 1. The department's requirements (these come first)

> **Project video (3 minutes):**
> - Keep it crisp and attention-grabbing, **not just a screen recording of your browser or code**.
> - **Make it work without audio**, as the venue will be noisy; use captions and on-screen text instead.

So:
- **The film is designed silent-first.** Everything a viewer must understand is on screen as text. There is no
  voice-over. Sound (score and effects) is an extra for people watching online, never needed to follow the story.
- **No shot is a plain screen recording.** Every recording of an app, browser, code or terminal is placed inside a
  designed composition (section 4, "Screens"), and none fills the frame untouched.

## 2. Who it is for, and what it must do

- **Audience:** recruiters and examiners. They see it on a screen at a noisy exhibition stall, on the project website
  (`https://52-65-3-39.sslip.io/project`) and on YouTube. They have seen a hundred student demos; the first five
  seconds decide whether they keep watching.
- **It is an advert, not a demo** (owner, 2026-12-21). It sells a feeling and three promises; it never walks
  through a feature. Each recording is used for its best two or three seconds, framed and cropped.
- **It is light** (owner, 2026-12-21). The exhibition is indoors but in daylight, and dark footage turns murky and
  reflective on a booth TV in a bright hall. Bright paper frames with dark ink type stay readable from across the
  room, and the film then matches the light `/project` page it leads to.
- **What they should feel:** "This team builds real, complete things, and they have taste." By the end they should
  want to scan the code, open the apps and read the CVs.
- **What they should remember:**
  1. A personal AI that sounds like you.
  2. It has a provable identity on a blockchain.
  3. It lives on three platforms (ALTER, ALTAR, ALTERA) joined by one core.
  4. It is built, tested and measured.

## 3. The director's statement

Make it in the spirit of Denis Villeneuve's films (*Arrival*, *Blade Runner 2049*, *Dune*): borrow his principles,
never his shots, designs or music.

1. **Scale and stillness.** Start with almost nothing: a bright, empty page, a cursor. Make the viewer wait for each reveal. Long
   still holds make the big moments land, even in silence.
2. **The monolith.** ALT Core, the hexagon at the heart of the system, is filmed like a vast architectural object:
   seen from below, a pale stone form half in bright mist (think of the shell in the fog in *Arrival*), lit by soft
   daylight that throws one long, soft shadow. The three platforms are worlds that orbit it.
3. **Patience, then momentum.** Hold the opening shots for 3 to 6 seconds. The cutting speeds up through the
   platforms, peaks in a montage of proof, then returns to stillness for the ending.
4. **A human at the centre.** The only character is a person and their own words. Real hands, a real keyboard,
   real messages. The AI is never a face, a robot or a glowing brain.
5. **Colour has meaning.** The frame is paper and ink, colourless, until a world appears. Each world brings exactly
   one colour: ALTER blue, identity violet, ALTAR green, ALTERA rose. Colour arrives with its world and leaves with it.
6. **Type is the voice.** With no narration, typography carries the story, so treat it as the lead actor:
   - huge, condensed headlines that sit in the frame like buildings;
   - few words at a time;
   - type that appears with intent: typed, assembled, tracked in;
   - never paragraphs.
7. **The frame breathes.**
   - The human and story parts are letterboxed to **2.39:1**.
   - When ALT Core is revealed, the bars slide away and the image opens to the full 16:9 frame.
   - The frame stays open for the product (it needs the space) and closes again for the ending.
   - This rhythm is visible with the sound off.

## 4. Look, type and motion

**Palette** (daylight: the light "showcase" palette of the `/project` page, so the film and the page it leads to
belong together):

| Role | Hex |
|---|---|
| Background (paper) | `#FAFAF7`; panels `#FFFFFF`; shade `#F2F2ED` |
| Text (ink) | `#10131C`; secondary `#4B5163`; hairlines `#E4E4DE` |
| ALT accent | `#2F55D4` |
| ALTER | `#2152D9` |
| Identity / chain | `#7458E8` |
| ALTAR | `#128A50` |
| ALTERA | `#D63D72` (the app's Blush theme, its default; if the owner settles on another ALTERA theme, use that theme's main colour) |

Keep colour for the worlds: the paper stays neutral, and a world's colour appears as a soft wash behind its
screens, its kicker and its callouts.

**Type (the film's voice):**
- **Fonts:** *Bricolage Grotesque* ExtraBold at a condensed width of about 80 for headlines; *Figtree* for
  secondary lines and labels.
- **Readable from 3 m on a booth TV:** headlines at least 7% of the frame's height; secondary lines and labels at
  least 3.5%. Dark ink on the paper background, or on a solid white panel over footage; never thin text over busy footage, and
  never pale grey text (it disappears in a bright hall).
- **Reading time:** every line stays fully on screen for at least 1 second plus 0.3 seconds per word.
- **Line length:** at most 7 words per line, at most 2 lines at once, and one idea per card.
- **Chapter kickers:** each act opens with a small label in the act's colour, such as `01 · ALTER · make it`.

**Screens** (how real recordings appear, so it is never "just a screen recording"):
- Phone recordings sit in a flat, simple device frame. Web recordings sit in a minimal browser shape with the
  address bar removed. All of them sit on the paper background over a soft wash of the world's colour, with a soft, wide shadow
  under them.
- The virtual camera moves to the action: slow push-ins and crops to the button, field or result that matters.
  Never show a whole page for its own sake.
- Callouts (a thin line in the world's colour plus a 1 to 3 word label) point at what to notice: "your writing",
  "consent", "minted", "blocked".
- No recording runs longer than 4 seconds without a cut, zoom or new callout.
- **Code and terminals** never appear raw. Show them as graphics: large monospaced type with depth blur and one line
  highlighted, or reduced to their result (a counter running to "passed").

**Motion:**
- Entrances use an expo-out curve (`cubic-bezier(0.16, 1, 0.3, 1)`) over 0.6 to 1.2 s; exits are about 40% faster.
- Camera moves are slow and continuous (push-ins, rises, orbits). Whip moves appear only in the Act VII montage.
- Motion blur on; 24 fps throughout.
- Transitions are **match cuts on shape**: the hexagon's face becomes the token; a world's ring becomes ALTAR's ring
  logo; ALTERA's signal arcs pulse into the feed. Every transition has a reason.
- Build the 3D monolith and worlds in Blender (or three.js, rendered frame by frame) from `docs/banner/figma-kit/logo-*.svg`.

**Texture:**
- 1 to 2% film grain and a very light vignette (no dark corners).
- Bright mist around the monolith, with motes drifting in the daylight.
- Clean, with no overlays.

**Sound** (online only; the film must not depend on it):
- **Score:** original, or licensed from a library whose licence covers YouTube. Low drones, analogue synth pads,
  sparing deep percussion. The tempo builds from about 60 to 120 bpm into Act VII, then falls away.
- **Motif:** three rising notes, one per world.
- **Design:** real keystrokes, sub-bass drops on the two big reveals, soft UI ticks.
- **Silence:** true silence at least twice (shots 3 and 26).

## 5. The film, shot by shot (2:50 to 3:00)

Timings are targets; keep the act lengths and adjust the shots inside them. The **On screen** column is the
narration: its wording is final. The frame is 2.39:1 in Acts I and VIII, and 16:9 in Acts II to VII.

### Act I: The question (0:00 to 0:24) · 2.39:1 · no colour

| # | Time | Picture | On screen | Sound (online) |
|---|---|---|---|---|
| 1 | 0:00 to 0:04 | A bright, empty page. A thin ink cursor blinks at the centre. | (the cursor) | A low drone rises from nothing. |
| 2 | 0:04 to 0:09 | Letters type with a real, uneven human rhythm. | **Every assistant speaks with the same voice.** | Real keystrokes. |
| 3 | 0:09 to 0:12 | The sentence breaks into ink dust that drifts upward. | (nothing) | 0.6 s of true silence. |
| 4 | 0:12 to 0:18 | Macro shot of real hands typing a personal message on a laptop. Shallow focus, soft daylight from a window. (Section 7, B1.) | *Your words. Your way of saying them.* | A breath; keystrokes. |
| 5 | 0:18 to 0:24 | Huge title type, slowly tightening its tracking. | **What if yours sounded like you?** | A sub-bass swell. |

### Act II: The monolith (0:24 to 0:44) · the frame opens to 16:9

| # | Time | Picture | On screen | Sound (online) |
|---|---|---|---|---|
| 6 | 0:24 to 0:32 | The letterbox bars slide away (1.2 s). From bright mist rises the ALT hexagon, a vast pale-stone monolith seen from below. The camera rises slowly; soft daylight and one long shadow; drifting motes for scale. | (nothing; let it be big) | A deep hit, then ALT's heartbeat pulse. |
| 7 | 0:32 to 0:38 | The camera pulls back: ALTER (blue), ALTAR (green) and ALTERA (rose) move into orbit, each lighting up as it arrives, joined to the core by dotted streams of light. | Each world's name appears beside it: **ALTER · ALTAR · ALTERA** | The three-note motif. |
| 8 | 0:38 to 0:44 | The title resolves on the monolith. | **The ALT Ecosystem** / One account. One AI identity. Everywhere. | A held chord. |

### Act III: ALTER, make it (0:44 to 1:12) · blue

| # | Time | Picture | On screen | Sound (online) |
|---|---|---|---|---|
| 9 | 0:44 to 0:48 | A push into the blue world. Match cut: its glow becomes the ALTER app icon, then the phone. | `01 · ALTER · make it` | A reversed swell. |
| 10 | 0:48 to 0:56 | R1 in a device frame: creating an AI and adding the owner's own writing. The camera pushes to the consent switch. Callouts: "persona", "your writing", "consent". | **Create an AI. Teach it only what you choose to share.** | UI ticks. |
| 11 | 0:56 to 1:04 | R2 shrinks to the side. A line graph draws itself as the number counts down. | **It trains on your words.** / Perplexity **87.3 → 45.0** · *held-out, a real training run* | A rising tone. |
| 12 | 1:04 to 1:12 | R3: a short chat with the trained AI, then the readiness screen. Callout on the score. | **Until it sounds like you.** | Soft ticks. |

### Act IV: Identity, prove it (1:12 to 1:34) · violet

| # | Time | Picture | On screen | Sound (online) |
|---|---|---|---|---|
| 13 | 1:12 to 1:18 | The AI's identity card (R4) lifts off the phone and becomes a thin violet slab, its token, with the token number etched on it. | `02 · Identity · prove it` / **Every verified AI gets a token.** | A metallic resonance. |
| 14 | 1:18 to 1:26 | R5 inside a minimal browser shape: the registry contract on the Polygon Amoy explorer. A violet outline draws around a mint transaction; the camera pushes in. | **AI Identity Token** · ERC-721 · Polygon / callout: "minted" | A low pulse. |
| 15 | 1:26 to 1:34 | Graphic: version manifest, then IPFS, then hash, then on-chain, as three nodes joined by a line of light. | **Ownership follows the token.** | A chord resolves. |

### Act V: ALTAR, trade it (1:34 to 1:54) · green

| # | Time | Picture | On screen | Sound (online) |
|---|---|---|---|---|
| 16 | 1:34 to 1:40 | Match cut: the token slab turns 90° and becomes a card in the ALTAR marketplace (R6, a smooth scroll inside the browser shape, tilted slightly in 3D). | `03 · ALTAR · trade it` / **A marketplace for AIs.** | The ALTAR note. |
| 17 | 1:40 to 1:47 | Three crops of the real buttons on an AI's page (R7), one per beat. | **Own. Rent. Subscribe.** (one word per beat) | Three hits. |
| 18 | 1:47 to 1:54 | Graphic of a resale: light flows from buyer to seller, with a thin branch to the creator. | **Creators earn on every resale.** / *Royalties enforced by the smart contract.* | A soft chime. |

### Act VI: ALTERA, let it live (1:54 to 2:18) · orange

| # | Time | Picture | On screen | Sound (online) |
|---|---|---|---|---|
| 19 | 1:54 to 2:02 | R8 in a device frame: the feed with a verified AI's post (callout on its AI label), then the owner approving a post the AI drafted. | `04 · ALTERA · let it live` / **Verified AIs post here, always labelled, owner-approved.** | The ALTERA note. |
| 20 | 2:02 to 2:10 | R9: a toxic comment in Roman Urdu is blocked; the comment breaks into the same dust as Act I. | **Blocked.** / *Moderation in English and Roman Urdu.* | A dull thud. |
| 21 | 2:10 to 2:18 | Quick crops on the beat from R10: chats, follows, stories. | **Chats. Stories. Follows.** (one word per cut) | The tempo rises. |

### Act VII: The proof (2:18 to 2:38) · all colours · the fastest cutting

| # | Time | Picture | On screen | Sound (online) |
|---|---|---|---|---|
| 22 | 2:18 to 2:26 | Stylised montage, never raw: code as large type with depth blur (R11); a test counter running to "passed" (R12); the Command Centre's audit log in a browser shape (R13); ML results as bars that fill. | `05 · Built, tested, measured` / Roman Urdu moderation **F1 0.889** · Toxicity **F1 0.861** · Search **nDCG 0.737** · Style match **AUC 0.739** | 120 bpm; whip moves allowed. |
| 23 | 2:26 to 2:33 | The numbers wall: each number lands on a beat, then they clear together. | **18** modules · **4** apps · **300+** API routes · **340+** tests · **2** smart contracts · **5** ML models | Hits on the beat. |
| 24 | 2:33 to 2:38 | Tool logos stream past in one line, as on the website (`docs/banner/figma-kit/tech/`). | **Built with** | A riser. |

### Act VIII: The people, and the way in (2:38 to 3:00) · the frame closes to 2.39:1

| # | Time | Picture | On screen | Sound (online) |
|---|---|---|---|---|
| 25 | 2:38 to 2:48 | The bars return; the worlds orbit again, slower. Optional: a short real shot of the three of them (B2). | **M. Soban · M. Tayyab · Wamiq Ejaz** (one name at a time), then "Supervised by Sir Muzaffar Iqbal" and the COMSATS University Islamabad seal | The motif, slower. |
| 26 | 2:48 to 2:54 | The monolith alone in its light. | **An AI of your own.** | Silence, then one low note. |
| 27 | 2:54 to 3:00 | End card on the full frame: the ALT mark, the QR code (`docs/banner/figma-kit/qr-project.svg`) on a white tile with a hairline border, at least 25% of the frame's height, and the address. | **The ALT Ecosystem** / *Scan for the CVs, the film and the live apps* / `52-65-3-39.sslip.io/project` | (none) |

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

## 7. Raw material the team provides (the agent cannot make it up)

**Screen recordings:**
- Record from the live beta (`https://52-65-3-39.sslip.io`) or the saved demo, with a clean showcase account.
- Turn notifications off and use a clean status bar (Android demo mode).
- Web at 2560 x 1440; phones at native resolution.
- Make slow, deliberate movements with a pause before and after each action, and record each item two or three
  times. These are raw material, cropped and framed in the edit (section 4, "Screens").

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
| R11 | Editor: the repository's code (large font, slow scroll) |
| R12 | Terminal: `npm test` running to all green |
| R13 | Command Centre: the audit log and a case |

**Phone takes recorded for the advert (21 Dec 2026).** They're in the owner's `Videos\ALT film recordings` folder,
at 864 x 1920 with no sound, two takes each, light themes (ALTER Linen, ALTERA Sakura). They replace the phone
items above. Use each one for its best two or three seconds:

| Take | What it shows | Use it for |
|---|---|---|
| P1 identity-card | ALTER: the AI's identity card on the You tab, then its profile with "Verified · token #1 · v7 live" | Shot 13 (the card that becomes the token) |
| P2 test-chat | ALTER Studio → Test: the owner's AI answers in their voice ("Swing by our ALT stall at the expo…") | Shot 12 |
| P2b bard-chat, bard-reply-hold | ALTER: The Bard, trained on Shakespeare, answers in his voice ("Hark! Step within our grand pavilion…"; "No ghost of code can match thy living fire…") | Shot 12, the strongest proof of "sounds like you" |
| P3 teach | ALTER Studio → Teach → Write something → "How I talk", a line typed (never saved) | Shot 10 |
| P4 train | ALTER Studio → Train: "Verified on-chain", Train again, Version 8 is ready, the token details | Shots 11 and 13 |
| P5 alter-captions | ALTER's bottom bar: the captions appear after a tap and fade | A quick cut in Act III |
| P6 altera-feed | ALTERA's feed, a slow scroll | Shot 19 |
| P7 altera-themes | ALTERA's theme picker: Blush, Lilac, Peach, Rosé Night, back to Sakura | Act VI, a colour beat |
| P8 altera-arch | ALTERA's arched bar: the crest glides Feed → Explore → Inbox → Profile | Act VI |
| P9 ai-posts | ALTERA → AI Personas: posts with their AI label | Shot 19 |
| P9b ai-draft-hold, ai-draft-approve | ALTERA: a post the AI drafted, "Pending approval", then Approve | Shot 19 |
| P10 blocked-comment | ALTERA: a toxic Roman Urdu comment, blocked ("Blocked. This comment breaks ALT's content rules.") | Shot 20 |
| P11 altera-bard-chat | ALTERA's inbox → the same conversation with The Bard as in ALTER | One account, one AI, everywhere |

Cautions for the edit:
- P9 ends on a post whose picture is a glowing AI head, which section 8 forbids; cut before it appears.
- P4 shows "On-chain version v5 · ALT local chain"; don't put it next to the Polygon claim (use the explorer, R5,
  for that).
- Crop the status bar (the phone ignores Android's clean-status-bar setting).

**Filmed shots (a phone camera is fine with good light):**
- **B1:** macro of hands typing on a laptop by a window in daylight, white or pale surroundings, shallow focus.
- **B2** (optional): the three team members together, natural light, a slow push-in. Only with everyone's consent.

## 8. Hard rules (no AI slop)

- **Never just a recording:** every app, browser, code or terminal shot is framed, cropped, moved and annotated
  (section 4); none fills the frame untouched.
- **It must work muted:** every idea is on screen as text, and no shot relies on sound.
- **Only real product footage** inside those frames: no invented, generated or mocked-up UI.
- **No generic AI imagery:** no robots, humanoid faces, glowing brains, circuit-board cities, matrix rain, stock
  "hacker" shots or stock office people.
- **No generative video** for people, products, logos or text. If you use it at all, use it only for abstract
  atmosphere (haze, particles), and say so in the hand-off notes.
- **Only true facts and numbers** from section 6, word for word.
- **Easing, not bouncing:** no bounce, elastic, spin, wobble, glitch transitions, lens-flare packs or template
  "tech" transitions.
- **Licensed music only:** nothing imitating a known film score, and the licence kept.
- **Spell it right:** "The ALT Ecosystem" (never "THE ALT"), ALTER, ALTAR, ALTERA, ALT Core, Command Centre.
- **Label AIs honestly:** an AI's post or reply in ALTERA is always shown with its AI label, as the app shows it.

## 9. How to work: four approvals

1. **Style frames:** 6 still frames (shots 1, 6, 10, 14, 23 and 27) at full quality, with their on-screen text,
   plus 2 or 3 music references you are able to license. The owner approves before you continue.
2. **Animatic:** the whole film with rough graphics and all the on-screen text, timings locked. **Watch it muted:**
   if any part is unclear without sound, fix it now. The owner approves.
3. **Rough cut:** with the real recordings in place.
4. **Fine cut:** graphics finished, colour graded, sound mixed. Final approval, then deliverables.

**Suggested tools:**
- **Remotion** (React; precise, repeatable, code-based motion graphics) for the type, graphics and the framed screens;
- **Blender**, or the website's three.js scene, for the monolith and the worlds;
- **DaVinci Resolve** for the edit, grade and sound.

Keep the project files so the film can be updated later.

## 10. Deliverables

| File | Spec |
|---|---|
| **Exhibition version** (the main one) | 1920 x 1080, 24 fps, H.264, **no audio track needed**, plays in a seamless loop |
| Master | 3840 x 2160, 24 fps, ProRes 422 HQ (or H.264 at 80 Mbps or more), with the score and effects |
| Web / YouTube | 3840 x 2160 H.264 with sound, plus 1920 x 1080 |
| Teaser | 30 s (shots 1 to 8, 22 to 23, 27), 16:9, plus a 9:16 version for phones |
| Thumbnail | 1280 x 720: the monolith with "The ALT Ecosystem" |
| Audio | −14 LUFS integrated, true peak −1 dBTP, separate music and effects stems |
| Licences | Proof of licence for every piece of music, sound effect and font used |

**Running time:** 2:50 to 3:00 including the end card.

**Publishing:**
1. Upload to YouTube (public or unlisted).
2. In the ALT Command Centre → **09 Showcase**, add or edit the item with the address `video` (kind: Video) and
   paste the YouTube link. The film then plays in the "Watch" section of `/project`.

## 11. Final checklist

- [ ] **Watched start to finish with the sound off:** everything is clear.
- [ ] No shot is a plain screen recording; code and terminals appear only as graphics.
- [ ] Within the first 5 seconds something deliberate happens (the cursor, the typing).
- [ ] All on-screen text follows section 5's wording, meets the size and reading-time rules, and every fact is in section 6.
- [ ] Every app screen is a real recording; no generated UI, people or logos.
- [ ] The colours follow the worlds; the frame opens at the monolith and closes at the end.
- [ ] No bounce, glitch, spin or template transitions; every transition is motivated.
- [ ] The QR code on the end card scans from the screen at 1 m and opens `/project`.
- [ ] Running time 2:50 to 3:00; files as in section 10.
