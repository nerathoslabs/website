"use client";

import { useSyncExternalStore } from "react";
import { motion } from "@/lib/motion";
import styles from "./moon-drift.module.css";

export function MoonDrift() {
  const { paused } = useSyncExternalStore(motion.subscribe, motion.getSnapshot, motion.getServerSnapshot);
  return <div aria-hidden="true" className={styles.moon} data-paused={paused} />;
}
