# The exhibition banner (2 x 3 ft)

The ALT Ecosystem's banner for the project exhibition: 24 x 36 in, portrait. **One QR code** opens the project
showcase on the live site (`https://52-65-3-39.sslip.io/project`), which holds the team's CVs, the film, the
poster and links to the live apps and the code, so what it shows can change without reprinting.

There are two ways to make it:
- **With a Figma design agent:** give it [`figma-agent-brief.md`](figma-agent-brief.md) and the [`figma-kit/`](figma-kit)
  folder (the QR code, ALT's and the platforms' logos, the tech logos and the COMSATS seal).
- **The version made in code** (below), ready to print as it is.

| File | What it is |
|---|---|
| `banner.pdf` | **Send this to the printer.** 24 x 36 in, vector: text, logos and the QR code stay sharp at any size. |
| `banner-bleed.pdf` | The same with 0.5 in of extra background on every side (25 x 37 in), for printers that ask for bleed. |
| `banner.svg` | The artwork to edit: drag it onto a Figma canvas (it opens as layers; fonts: Bricolage Grotesque and Figtree, both in Figma). |
| `banner-preview.png` | A small picture of the whole banner, to share. |
| `figma-kit/` | The pieces on their own, for designing it by hand or with an agent. |
| `make-banner.mjs`, `print.mjs` | How the files are made (below). |

The PDFs are not in git (the repository keeps PDFs out); `node docs/banner/print.mjs` makes them in this folder.

## The QR code

7.6 in (19.3 cm) square on plain white (the department's minimum is 10 cm), headed "The whole project, one code."
with a list of what is inside and the address printed underneath for anyone who can't scan.

**Before printing, fill the showcase** in the ALT Command Centre (`/command` → **09 Showcase**): the CVs (kind CV:
the PDF and a photo), the film (kind Video: the YouTube link), the poster, and a folder link if you want one. They
appear on `/project` in the Team and Watch sections.

**Test-scan a printed proof** with two or three different phones before the final print.

The address `52-65-3-39.sslip.io` is the beta server's IP address. If the server moves, the code stops working. With a
domain of your own, regenerate the banner and the kit with it (below) before printing.

## Changing it

```bash
node docs/banner/make-banner.mjs                       # writes banner.svg, banner-bleed.svg, the .html files and figma-kit/
node docs/banner/make-banner.mjs --base https://your.domain   # the same, with another address in the code (and the kit)
node docs/banner/print.mjs                             # banner.pdf, banner-bleed.pdf, banner-preview.png (needs Edge or Chrome)
```

Names, the supervisor and what the code opens are at the top of `make-banner.mjs`. The technology logos come from
`apps/altar-web/src/app/project/tech.js` (paths from Simple Icons; the names and marks belong to their owners).
