# nerathos.com

The website of Nerathos Labs. Its editorial cover features *Local night*, a computational mountain landscape with a moving star field inside the moon.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run lint
```

Built with Next.js (App Router) and TypeScript. Styling is plain CSS with custom properties; there is no CSS framework and no animation library.

## Cover

The home page follows the editorial design system. The landscape fills the viewport. The fonts are bundled locally.

The landscape is served in desktop and mobile crops. The moon is drawn as a circle at display resolution. Its star field moves behind a vector mask of the foreground ridge. The coordinates in src/components/moon-drift.module.css register the moon with each crop.

Click the image or focus it and press Space to pause or resume. The moon starts still when the visitor requests reduced motion, and the complete landscape is visible with JavaScript disabled.
