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
    <button type="button" className={styles.button} onClick={motion.toggle} aria-label={label} data-needs-script />
  );
}
