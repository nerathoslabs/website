"use client";

import { useSyncExternalStore } from "react";
import { motion } from "@/lib/motion";
import styles from "./motion-toggle.module.css";

/** Stops and resumes every plate on the page. */
export function MotionToggle() {
  const { paused, available } = useSyncExternalStore(motion.subscribe, motion.getSnapshot, motion.getServerSnapshot);
  if (!available) return null;
  const label = paused ? "Resume motion" : "Pause motion";
  return (
    <button type="button" className={styles.button} onClick={motion.toggle} aria-label={label} title={label} data-needs-script>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d={paused ? "M7 4.5v15l12.5-7.5z" : "M7 4h3.5v16H7zM13.5 4H17v16h-3.5z"} />
      </svg>
    </button>
  );
}
