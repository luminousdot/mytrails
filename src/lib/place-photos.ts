import photos from "../../data/place-photos.json";
import { fold } from "./race-utils";
import type { Race } from "./types";

/**
 * A high-quality landscape photo of the place a race starts, from Unsplash,
 * picked by scripts/unsplash-photos.mjs into data/place-photos.json (keyed by
 * town and country). Unsplash asks for the photo to be hotlinked and credited.
 */
export type PlacePhoto = {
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

const table = photos as Record<string, PlacePhoto | null>;

export function placeKey(race: Pick<Race, "city" | "country">): string | null {
  if (!race.city) return null;
  return fold(`${race.city}, ${race.country}`);
}

export function placePhoto(race: Pick<Race, "city" | "country">): PlacePhoto | null {
  const key = placeKey(race);
  return (key && table[key]) || null;
}

export function sized(photo: PlacePhoto, width: number): string {
  const sep = photo.url.includes("?") ? "&" : "?";
  return `${photo.url}${sep}w=${width}&q=80&auto=format&fit=crop`;
}
