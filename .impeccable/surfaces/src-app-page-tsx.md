---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: []
---

# Cover (`/`)

## Scope and mode

Single-screen cover for nerathos.com while the landing's structure is still being defined. Mode: Experience. The plate and the name are the whole page.

## Audience and job

A visitor who opens the domain for under a minute: a startup-program evaluator, or someone who heard the name. Job: leave knowing the name and able to recognise the plate. There is no action to take yet; no link, form or contact is offered because none is confirmed.

## Content and constraints

- Wordmark "Nerathos". Legal line "© <year> Nerathos Labs". Nothing else is written on the page.
- One control: stop or resume the motion.
- Composition reference from the founder: prometheus.ai (one screen, living backdrop edge to edge, the name alone in the centre, a small footer over the backdrop). Interpret, do not copy.
- Visual language from the founder's brand manual v0.3, kept outside this repository: palette, typefaces, the art direction and the motion were all chosen by the founder from options.
- Dark theme only for now.
- No invented claims, contacts, social links or legal pages.

## Direction contract

THESIS: The cover is one plate of deep space, computed in the browser and printed as a halftone: a band of gas and stars crosses it behind the name. The name sits in front of it, alone. It refuses the startup hero of headline, subcopy and button.

OWN-WORLD: Carbon Black ground. The plate prints in two inks on one screen at 45 degrees: indigo for faint gas and faint stars, lavender for hot gas and bright stars. Wordmark in Instrument Sans 500, tracked in by 0.035em, ivory. Legal line in Instrument Sans, 13 px, grey. The pause button is 44 px square with a one-pixel line border and a 10 px radius. Flat, no shadows, no glow.

STORY: The visitor watches space print itself from the top, reads the name on the band of stars, and leaves with "Nerathos" tied to that printed sky.

FIRST VIEWPORT: 100svh, no scroll. The plate fills it. The band runs from the lower left to the upper right at about 17 degrees and is brightest behind the name. Wordmark centred, about half the width on a desktop screen and three quarters on a phone, lifted slightly above the true centre by the footer row. Footer over the plate: legal line left, pause button right. No primary action.

SIGNATURE INTERACTION AND MOTION: One entrance on load: space prints diagonally over 2.4 s, each dot growing from nothing. Then a slow drift: the gas moves along the band and some stars twinkle. The text never animates. Reduced motion gets a finished still plate and no entrance. Where WebGL2 is unavailable, software-only, or scripts are off, a captured still of the same plate stands in.

FORM: The founder's choice on 2026-12-12, pointing at the wordmark plate of the brand manual (the name over the band of stars, no cloud) and asking for that to be the cover. It replaces the earlier cover with a nebula and a lime cloud.

## Unresolved

- Everything marked as a proposal in the brand manual still waits for the founder's approval, including the pause button's measures.
- Keyboard focus colour: lavender is in use; lime is the other option on the table.
- Tab icon and share image are stand-ins; the logo is not designed.
- Light theme.
- The founder is trying a new visual language proposal; the cloud and the other sceneries of manual v0.3 are not on the cover and may change.
