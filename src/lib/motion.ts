/**
 * Whether the plates on the page are moving. Shaped for React's useSyncExternalStore.
 * The server snapshot is what the prerendered HTML shows before the browser takes over.
 */

export type Motion = {
  paused: boolean;
  /** False where the browser cannot draw the plates, so their control can step aside. */
  available: boolean;
};

const REDUCED = "(prefers-reduced-motion: reduce)";
const SERVER: Motion = { paused: false, available: true };

const listeners = new Set<() => void>();
/** null means the visitor has not chosen: follow the system's motion preference. */
let chosen: boolean | null = null;
let available = true;
let cached: Motion = SERVER;

const emit = () => listeners.forEach((notify) => notify());

export const prefersReducedMotion = () => window.matchMedia(REDUCED).matches;

export const motion = {
  subscribe(notify: () => void) {
    const media = window.matchMedia(REDUCED);
    listeners.add(notify);
    media.addEventListener("change", notify);
    return () => {
      listeners.delete(notify);
      media.removeEventListener("change", notify);
    };
  },
  getSnapshot(): Motion {
    const paused = chosen ?? prefersReducedMotion();
    if (cached.paused !== paused || cached.available !== available) cached = { paused, available };
    return cached;
  },
  getServerSnapshot(): Motion {
    return SERVER;
  },
  toggle() {
    chosen = !motion.getSnapshot().paused;
    emit();
  },
  setAvailable(next: boolean) {
    if (available === next) return;
    available = next;
    emit();
  },
};
