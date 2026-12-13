import type { Metadata } from "next";
import Image from "next/image";
import { MoonDrift } from "@/components/moon-drift";
import { MotionToggle } from "@/components/motion-toggle";
import { site } from "@/lib/site";
import styles from "./page.module.css";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Cover() {
  return (
    <main className={styles.page}>
      <div className={styles.art}>
        <picture>
          <source media="(max-aspect-ratio: 3/2)" srcSet="/plates/fig-1-local-night-movil.webp" />
          <Image
            unoptimized
            src="/plates/fig-1-local-night.webp"
            width={2400}
            height={842}
            alt="An indigo mountain range in daylight. A star-filled moon rises behind a low crest on the left."
            loading="eager"
            fetchPriority="high"
          />
        </picture>
        <MoonDrift />
      </div>
      <MotionToggle />
      <small className={styles.copyright}>© 2026 {site.legalName}</small>
    </main>
  );
}
