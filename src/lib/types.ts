import type { PublishedRegistration, RegistrationMode } from "./registration-config";

// Shape of data/races.json (crawler/merge.py), plus races organisers publish.

export type RaceDistance = {
  name?: string;
  distance_km?: number;
  elevation_gain_m?: number;
  itra_points?: number;
  time_limit_hours?: number;
  url?: string;
  /** From the organiser: "08:00" local time. */
  start_time?: string;
  /** From the organiser, in course order. */
  aid_stations?: AidStation[];
  /** From the organiser: their GPX for this distance. */
  gpx_url?: string;
};

export type AidStation = { name: string; km: number };

export type Race = {
  id: string;
  slug: string;
  name: string;
  country: string;
  country_code?: string;
  city?: string;
  date_start: string; // YYYY-MM-DD
  date_end?: string;
  lat: number;
  lng: number;
  /** A light copy of the course, [lng, lat] points, when we have its route: drawn on map covers. */
  track?: [number, number][];
  registration_url?: string;
  registration_mode?: RegistrationMode;
  registration?: PublishedRegistration;
  itra_url?: string;
  itra_points?: number;
  description?: string;
  website?: string;
  /** A photo from ITRA or the race's own site; absent means the app draws a cover. */
  cover?: { url: string; source: "itra" | "website" | "mountain-race" | "organiser" };
  /** More photos, organiser uploads only. */
  photos?: string[];
  /** Set when the organiser submitted or claimed this page and it was approved. */
  organizer?: { name: string; since: string };
  /** Race series the event belongs to, such as WST. */
  series?: { slug: string; title: string }[];
  /** Stats of the GPX track behind the elevation profile; the points are in data/profiles/<id>.json. */
  profile?: {
    distance_km: number;
    elevation_gain_m: number;
    elevation_loss_m: number;
    max_m: number;
    min_m: number;
    url: string;
    /** Which of the race's distances the track is, when it matches one. */
    distance_name?: string | null;
  };
  /** Where the data came from, organiser's own source first. */
  sources?: string[];
  /** The race's official logo, when its organiser gave one. */
  logo_url?: string;
  distances: RaceDistance[];
  source: string;
};

export type RaceSeries = {
  slug: string;
  title: string;
  logo_url?: string;
  cover_url?: string;
  url: string;
};

/** One year's edition of a race in a series, as mountain-race.rs lists it. */
export type SeriesEdition = {
  id: string;
  /** Same across years: "povlen-trail". */
  race_key: string;
  /** Without the year: "Povlen Trail". */
  name: string;
  date_start: string;
  city?: string;
  country: string;
  distances: RaceDistance[];
  canceled?: boolean;
  /** The edition's page on mountain-race.rs. */
  url?: string;
  /** The race's page in our calendar, when this edition is in it. */
  slug?: string;
};

/** A race of a series across the years, newest edition first. */
export type SeriesRace = {
  race_key: string;
  name: string;
  editions: SeriesEdition[];
};

export type SeriesDetail = {
  series: RaceSeries;
  races: SeriesRace[];
};

export type RaceDataset = {
  crawled_at: string;
  sources: string[];
  series: RaceSeries[];
  races: Race[];
};

/** Distance buckets runners actually plan around. */
export type DistanceBucket = "short" | "half" | "marathon" | "long" | "ultra";

export type RaceFilters = {
  country: string; // "all" or a country name
  series: string; // "all" or a series slug
  distance: "all" | DistanceBucket;
  itraOnly: boolean;
  search: string;
};
