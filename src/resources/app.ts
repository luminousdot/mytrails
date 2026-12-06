export const app = {
  name: "mytrail.run",
  description: "Trail and mountain races across Southeast Europe, in one calendar.",
  // The floating "Ask Summi" panel. Off for now (4 Dec 2026); set true to bring it back.
  askSummi: false,
  /** Where the site lives, for canonical links, social cards and structured data. */
  baseURL: process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.getmytrail.run",
};
