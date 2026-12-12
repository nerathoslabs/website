"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { motion, prefersReducedMotion } from "@/lib/motion";
import { createPlate, type Box, type Plate, type PlateSettings } from "@/lib/plate-renderer";

type Props = {
  settings: PlateSettings;
  /** What the plate shows, for people who cannot see it. */
  label: string;
  /** Plays the entrance once, when the plate is ready. Only the cover does. */
  entrance?: boolean;
  className?: string;
  /** Styles the still picture shown where the browser cannot draw the live plate. */
  stillClassName?: string;
};

/**
 * A plate of space, drawn live. It fills the box its class gives it.
 * Text set in front of it marks itself with data-plate-quiet, and the largest stars keep away from it.
 */
export function SpacePlate({ settings, label, entrance = false, className, stillClassName }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const plateRef = useRef<Plate | null>(null);
  const { paused, available } = useSyncExternalStore(motion.subscribe, motion.getSnapshot, motion.getServerSnapshot);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const inFront = [...(canvas.parentElement?.querySelectorAll<HTMLElement>("[data-plate-quiet]") ?? [])];
    let plate: Plate | null = null;
    let gone = false;

    const layout = () => {
      const origin = canvas.getBoundingClientRect();
      plate?.layout(
        inFront.map((element): Box => {
          const box = element.getBoundingClientRect();
          return [box.left - origin.left, box.top - origin.top, box.right - origin.left, box.bottom - origin.top];
        }),
      );
    };

    const start = async () => {
      /* With reduced motion requested there is no entrance: the plate is simply there. */
      const made = await createPlate(canvas, settings, { entrance: entrance && !prefersReducedMotion() });
      if (gone) {
        made?.destroy();
        return;
      }
      plate = plateRef.current = made;
      motion.setAvailable(made !== null);
      layout();
      made?.setPaused(motion.getSnapshot().paused);
    };
    const restart = () => {
      plate?.destroy();
      plate = plateRef.current = null;
      void start();
    };
    /* Asking to keep the context is what lets the browser hand it back. */
    const keep = (event: Event) => event.preventDefault();

    void start();

    const sizes = new ResizeObserver(layout);
    sizes.observe(canvas);
    for (const element of inFront) sizes.observe(element);
    const sight = new IntersectionObserver(([entry]) => plate?.setVisible(entry.isIntersecting));
    sight.observe(canvas);
    canvas.addEventListener("webglcontextlost", keep);
    canvas.addEventListener("webglcontextrestored", restart);

    return () => {
      gone = true;
      sizes.disconnect();
      sight.disconnect();
      canvas.removeEventListener("webglcontextlost", keep);
      canvas.removeEventListener("webglcontextrestored", restart);
      plate?.destroy();
      plateRef.current = null;
    };
  }, [settings, entrance]);

  useEffect(() => {
    plateRef.current?.setPaused(paused);
  }, [paused]);

  if (!available) {
    return (
      <>
        <canvas ref={canvasRef} hidden />
        <div className={stillClassName} role="img" aria-label={label} />
      </>
    );
  }

  return <canvas ref={canvasRef} className={className} role="img" aria-label={label} />;
}
