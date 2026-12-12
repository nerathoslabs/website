/**
 * Site content. Components read from here so that copy can change without touching layout.
 * Only confirmed facts belong in this file.
 */
export const site = {
  /** Commercial name: the wordmark. */
  name: "Nerathos",
  /** Institutional name: legal line and formal contexts. */
  legalName: "Nerathos Labs",
  url: "https://nerathos.com",
  /** Provisional copy from the founder's brief. Used in metadata only, not shown on the cover. */
  description:
    "Nerathos Labs is an independent research and development laboratory exploring new frontiers in science and technology.",
} as const;
