# nerathos.com

The website of Nerathos Labs. For now it is a single cover: the name over a plate of deep space that is computed live in the browser and printed as a halftone. A band of gas and stars crosses the plate behind the name.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run lint
```

Built with Next.js (App Router) and TypeScript. Styling is plain CSS with custom properties; there is no CSS framework and no animation library.

## Where things are

| What | File |
| --- | --- |
| Name, legal name, description | `src/lib/site.ts` |
| The cover, and the settings of its plate | `src/app/page.tsx`, `src/app/page.module.css` |
| The plate's renderer (WebGL2) | `src/lib/plate-renderer.ts` |
| The plate as a component | `src/components/space-plate.tsx` |
| The pause state and its button | `src/lib/motion.ts`, `src/components/motion-toggle.tsx` |
| Colour tokens | `src/app/globals.css` |

## The plate

Nothing in the plate is a picture. It is drawn in passes:

1. **Space.** Gas and dust are marched through a tileable noise volume, at a quarter of the resolution. The result is how much light the gas gives, how hot it is, how much the dust lets through, and how dense the stars are.
2. **The cloud.** A plate may carry one cumulus, marched on its own, also at a quarter of the resolution. The cover has none, so this pass does not run there.
3. **The print.** The result is turned into the dots of a single halftone screen at 45 degrees, at full resolution: indigo for faint gas and faint stars, lavender for hot gas and bright stars, and lime for a cloud. A star is one dot of the screen.

When the page loads, space prints diagonally from the top over 2.4 seconds. After that the plate only drifts: the gas moves slowly along the band and some stars twinkle. The button in the corner stops it. With reduced motion requested there is no entrance and the plate is still.

Positions in a plate's settings are fractions of the plate. Sizes are measured against its mean side, the square root of its width times its height, so the gas keeps its share of the plate on a phone and on a wide screen alike.

Text set in front of a plate marks itself with `data-plate-quiet`. The largest stars keep out of those boxes, so that none can sit beside a word like a stray full stop.

Where the browser has no WebGL2, or only offers it through a software renderer, or scripts are off, the cover shows a picture of the plate from `public/plates`.

## Images

None of the images is generated or stock: each is a capture of this site.

| File | What it is |
| --- | --- |
| `public/plates/cover-wide.webp`, `cover-tall.webp` | Captures of the cover's plate. To redo them: open the page with reduced motion on, hide the name and the footer, and capture the viewport at 1600×1000 and 900×1600. |
| `src/app/opengraph-image.jpg` | A capture of the cover at 1200×630 without the footer. |
| `src/app/icon.png`, `apple-icon.png` | The N of the wordmark (Instrument Sans, SIL Open Font License) on the ground colour. A stand-in until there is a logo. |
