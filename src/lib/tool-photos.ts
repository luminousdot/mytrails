import photos from "../../data/tool-photos.json";

/**
 * A hero photo per tool page, hand-picked from Unsplash into
 * data/tool-photos.json. Unsplash asks for the photo to be hotlinked and the
 * photographer and Unsplash to be credited.
 */
export type ToolPhoto = {
  /** images.unsplash.com URL without size params; add &w= when using it. */
  url: string;
  /** Average colour, shown while the photo loads. */
  color?: string;
  alt?: string;
  photographer: string;
  /** Photographer's Unsplash profile, with UTM params. */
  profile: string;
  /** The photo's Unsplash page, with UTM params. */
  link: string;
};

const table = photos as Record<string, ToolPhoto | undefined>;

export function toolPhoto(tool: string): ToolPhoto | null {
  return table[tool] ?? null;
}

export function sizedToolPhoto(photo: ToolPhoto, width: number): string {
  const sep = photo.url.includes("?") ? "&" : "?";
  return `${photo.url}${sep}w=${width}&q=80&auto=format&fit=crop`;
}
