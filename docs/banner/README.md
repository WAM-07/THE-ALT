# The exhibition banner (2 x 3 ft)

The ALT Ecosystem's banner for the project exhibition: 24 x 36 in, portrait. Its six QR codes open pages of the
project showcase on the live site, so the files behind them can change without reprinting.

| File | What it is |
|---|---|
| `banner.pdf` | **Send this to the printer.** 24 x 36 in, vector: text, logos and QR codes stay sharp at any size. |
| `banner-bleed.pdf` | The same with 0.5 in of extra background on every side (25 x 37 in), for printers that ask for bleed. |
| `banner.svg` | The artwork to edit: drag it onto a Figma canvas (it opens as layers; fonts: Bricolage Grotesque and Figtree, both in Figma). |
| `banner-preview.png` | A small picture of the whole banner, to share. |
| `make-banner.mjs`, `print.mjs` | How the files are made (below). |

The PDFs are not in git (the repository keeps PDFs out); `node docs/banner/print.mjs` makes them in this folder.

## The QR codes

Each code is 4 in (10.2 cm) square on plain white, with its label underneath:

| Label | Opens |
|---|---|
| CV – M. Soban | `https://52-65-3-39.sslip.io/project/cv-soban` |
| CV – M. Tayyab | `https://52-65-3-39.sslip.io/project/cv-tayyab` |
| CV – Wamiq Ejaz | `https://52-65-3-39.sslip.io/project/cv-wamiq` |
| Project Video | `https://52-65-3-39.sslip.io/project/video` |
| Poster | `https://52-65-3-39.sslip.io/project/poster` |
| All in one | `https://52-65-3-39.sslip.io/project/all-in-one` |

**Before printing, add these items in the ALT Command Centre** (`/command` → **09 Showcase** → Add an item), with
exactly these addresses: `cv-soban`, `cv-tayyab`, `cv-wamiq` (kind CV: upload the PDF and a photo), `video` (kind
Video: paste the YouTube link), `poster` (kind Poster: upload the picture or PDF), `all-in-one` (kind Folder: paste
the shared folder's link, set so anyone with the link can view). Until an item exists, its code opens a "this page has
moved on" page that leads to the whole project.

**Test-scan a printed proof** with two or three different phones before the final print.

The address `52-65-3-39.sslip.io` is the beta server's IP address. If the server moves, the codes stop working. With a
domain of your own, regenerate the banner with it (below) before printing.

## Changing it

```bash
node docs/banner/make-banner.mjs                       # writes banner.svg, banner-bleed.svg and the .html files
node docs/banner/make-banner.mjs --base https://your.domain   # the same, with another address in the codes
node docs/banner/print.mjs                             # banner.pdf, banner-bleed.pdf, banner-preview.png (needs Edge or Chrome)
```

Names, the supervisor and the QR codes are at the top of `make-banner.mjs`. The technology logos come from
`apps/altar-web/src/app/project/tech.js` (paths from Simple Icons; the names and marks belong to their owners).
