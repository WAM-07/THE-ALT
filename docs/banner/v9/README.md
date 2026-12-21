# Poster v9: v6 as a portrait (24 x 36 in)

Owner, 21 Dec: use v6, but with the original version of the website, without the clutter, in portrait, "classy and
professional". Kept from v6: the palette, Figtree, the headline, the hexagon mark and the multicolour dot QR code.

Changed:

- One strong blue field (v6's ALTER blue) carries the headline; the mark sits in it, barely lighter than the ground.
- Four columns run down the page. The devices stand straight and cover only the website's empty margins, and each app's
  caption sits under its own device.
- ALTAR is the Original design. No chats: ALTER shows "Verified on-chain", ALTERA its AI Personas feed.
- The floating stat cards are gone. The extra height holds four steps (Teach, Train, Own, Share) told with real pieces
  of the apps, and the training result (perplexity 87.3 before, 45.0 after, on held-out text).
- Numbers, tools, team and the QR code (3.9 in) sit in one dark footer.

```bash
node poster.mjs     # poster-24x36.pdf, poster-24x36-bleed.pdf (0.5 in bleed all round, 25 x 37 in),
                    # poster-preview.png, poster-full.png
```

## Landscape (36 x 24 in), the one to print

Owner, 21 Dec: "that's good but make it landscape", then: the blue takes over and leaves the white as "a diminishing
square", and the devices are too symmetrical. So in `landscape.mjs` white is the ground of the whole sheet and runs off
three sides; the blue is one shape on it, the mark's hexagon coming in from the left with the claim, the QR code
(4.8 in), the team and the university; there is no dark footer. The devices are an uneven line-up: a large ALTER phone,
a smaller ALTERA phone and the website running off the right edge (only its empty margin is cut). The devices, captions
and steps are drawn by the same functions as the portrait's (`poster.mjs`).

```bash
node landscape.mjs  # landscape-36x24.pdf, landscape-36x24-bleed.pdf (37 x 25 in), landscape-preview.png, landscape-full.png
```

## The technology logos (`logos/`, landscape only)

Owner, 21 Dec: the real logos in the full grid of 24, without names, with the ugly ones swapped for other tools the project
used; and no "Screens are real captures" line (which also held the avatar credit). `GRID` in `landscape.mjs` holds them,
two rows of twelve level with the numbers. Out: Hugging Face, scikit-learn, Hardhat, AWS, ONNX Runtime. In: MetaMask,
DeepSeek, Firebase, Tailwind CSS, Qwen (all on the project's list, `apps/altar-web/src/app/project/tech.js`). Tried and
turned down: dotted around the sheet, a swarm, a shorter list of 16. `node landscape.mjs` says so if a logo comes too close
to the blue, a text, a picture or the trim.

- **Sources:** gilbarbara/logos, svgl.app, and the projects' own repositories for OpenZeppelin and IPFS. OpenZeppelin is
  cropped from its wordmark; nothing is redrawn. The marks belong to their owners. Claude Code is shown by Claude's logo.
- **Gemini and Antigravity are PNGs** (1024 px, made from the SVG beside them in Chrome): their blurred colours under a mask
  left stray hairlines in the PDF.

## The QR code as art (`qr/`)

Owner, 21 Dec: make the code artistic, with the three app logos as its corners; they liked v3's mosaic and picked
**B, Shapes** (`shapes()` in `qr/art.mjs`, vector). It is the same code as before (`../v6/qr-matrix.json`), drawn as suns,
drops, quarter rounds and pills, coloured by region, with the ALT mark in the middle.

- **Corners:** ring = the logo's own outline, centre = its A. Nothing inside a dark part may be white or bright: a white
  A stopped nearly every scan. The A is the app's colour on black; ALTERA's waves are darker lines in a whole ring.
- **Test:** `DECODE=<folder with jsqr and zxing-wasm> node robust.mjs <png>` reads it at 7 sizes x 3 blurs. Shapes: 20 of
  21 (the plain dot code: 20; v3's mosaic: 16). ZXing reads it from both landscape PDFs; jsQR alone finds the logo
  corners hard. **Scan a printed proof with an iPhone and an Android phone before the full print.**
- Other designs, not used: `node samples.mjs` (mosaic, portrait, collage, ink), `mosaic.py`, `repair.py` (city, leaves).
- The portrait poster still has v6's dot code.

## Print and checks

Text and shapes are vector. The screens are about 190 to 340 dpi at 24 x 36 in. The same PDF scales to any 2:3 size
(20 x 30, 16 x 24); A-series paper (A1, A2) has a different shape and needs its own layout.

Checked: the QR code opens `https://52-65-3-39.sslip.io/project` with ZXing and jsQR from the PNG at full, half and
quarter size and from all four PDFs rasterised with PDFium (jsQR alone misses the landscape's full-size PNG; ZXing reads it). **Still to do:** scan a printed proof with real phones, and look
at the blue on it, since the file is RGB and print shops convert it to CMYK.
