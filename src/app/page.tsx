import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { MotionToggle } from "@/components/motion-toggle";
import { SpacePlate } from "@/components/space-plate";
import type { PlateSettings } from "@/lib/plate-renderer";
import { site } from "@/lib/site";
import styles from "./page.module.css";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

/**
 * The cover's plate: a band of faint gas and stars that crosses the plate from the lower left
 * to the upper right and passes behind the name. `lead` opens it on the moment when the gas
 * is brightest behind the name.
 */
const plate: PlateSettings = {
  seed: 4.6,
  kind: "band",
  core: [0.5, 0.46],
  angle: 0.3,
  extent: [0.77, 0.148],
  gain: 0.5,
  dust: 1,
  stars: [0.045, 0.6],
  lead: 58,
};

const PLATE_LABEL = "A band of stars and faint gas crossing deep space, printed as a halftone.";

/** Cached for a day so the page stays prerendered and the year still turns over. */
async function CopyrightYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

export default function Cover() {
  return (
    <div className={styles.cover}>
      <SpacePlate settings={plate} label={PLATE_LABEL} entrance className={styles.plate} stillClassName={styles.still} />
      <noscript>
        <div className={styles.still} role="img" aria-label={PLATE_LABEL} />
      </noscript>
      <main className={styles.main}>
        <h1 className={styles.wordmark} data-plate-quiet>
          {site.name}
        </h1>
      </main>
      <footer className={styles.footer}>
        <p className={styles.legal} data-plate-quiet>
          © <CopyrightYear /> {site.legalName}
        </p>
        <MotionToggle />
      </footer>
    </div>
  );
}
