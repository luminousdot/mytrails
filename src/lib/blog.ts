import type { Locale } from "../i18n";

// The blog's posts. A trial of the Once UI blog blocks, so the posts live here
// as data rather than in a CMS or MDX. Each post is written in both languages.

export type Block =
  | { type: "p"; text: string }
  | { type: "h2"; id: string; text: string }
  | { type: "list"; items: string[] }
  /** A link to a page of ours, with its label. */
  | { type: "cta"; href: string; label: string };

type Localized = { title: string; excerpt: string; tag: string; body: Block[] };

export type Post = {
  slug: string;
  date: string; // YYYY-MM-DD
  /** The race whose photo (or drawn map) is the cover. */
  coverRace: string;
  featured?: boolean;
} & Record<Locale, Localized>;

export const posts: Post[] = [
  {
    slug: "new-race-page",
    date: "2026-12-03",
    coverRace: "velenje-trail",
    featured: true,
    sr: {
      title: "Nova stranica trke: mapa, usponi i okrepe",
      excerpt: "Staza preko celog ekrana, usponi obojeni po strmini i plan ishrane za svaku okrepu.",
      tag: "Novo",
      body: [
        { type: "p", text: "Probamo novi izgled stranice trke. U sredini je staza preko celog ekrana, levo su podaci o trci, desno plan ishrane, a dole visinski profil." },
        { type: "h2", id: "usponi", text: "Usponi na prvi pogled" },
        { type: "p", text: "Staza je obojena po strmini: siva je ravno i nizbrdo, žuta uspon od 5 do 10%, crvena strmo preko 10%. Tri najveća uspona imaju oznaku na vrhu, sa dužinom i visinom." },
        { type: "list", items: ["Pređi preko obojenog dela da vidiš dužinu, uspon i prosečan nagib.", "Klikni na deo staze da ga označiš na visinskom profilu.", "Pomeraj se po profilu i tačka na mapi te prati."] },
        { type: "h2", id: "okrepe", text: "Okrepe i plan ishrane" },
        { type: "p", text: "Okrepe su na mapi kao brojevi. Plan ishrane za svaku računa koliko tečnosti i ugljenih hidrata da poneseš do sledeće." },
        { type: "cta", href: "/races/velenje-trail/map", label: "Pogledaj Velenje trail" },
      ],
    },
    en: {
      title: "A new race page: the map, the climbs and the aid stations",
      excerpt: "The course across the whole screen, climbs coloured by steepness, and a fuel plan for every aid station.",
      tag: "New",
      body: [
        { type: "p", text: "We're trying a new race page. The course fills the middle of the screen, the race details sit on the left, the fuel plan on the right and the elevation along the bottom." },
        { type: "h2", id: "climbs", text: "Climbs at a glance" },
        { type: "p", text: "The line is coloured by steepness: grey on the flat and downhill, amber from 5 to 10%, red above 10%. The three biggest climbs are labelled at their summit with their length and height." },
        { type: "list", items: ["Hover a coloured stretch to see its length, climb and average grade.", "Click a stretch to mark it on the elevation profile.", "Move along the profile and a dot follows on the map."] },
        { type: "h2", id: "aid-stations", text: "Aid stations and the fuel plan" },
        { type: "p", text: "Aid stations show on the map as numbers. The fuel plan works out how much fluid and carbs to carry from each one to the next." },
        { type: "cta", href: "/races/velenje-trail/map", label: "See Velenje Trail" },
      ],
    },
  },
  {
    slug: "itra-points",
    date: "2026-11-28",
    coverRace: "avala-trail-race",
    sr: {
      title: "Šta su ITRA bodovi i zašto ih skupljaš",
      excerpt: "Bodovi od 0 do 6 govore koliko je trka zahtevna, i neke velike trke ih traže za prijavu.",
      tag: "Vodič",
      body: [
        { type: "p", text: "ITRA (International Trail Running Association) svakoj trci koju ocenjuje daje od 0 do 6 bodova. Što je trka duža i ima više uspona, to nosi više bodova." },
        { type: "h2", id: "kako-se-racunaju", text: "Kako se računaju" },
        { type: "p", text: "Osnova je km-napor: dužina u kilometrima, plus jedan kilometar za svakih 100 m uspona. Trka od 30 km sa 1.500 m uspona tako vredi kao 45 km po ravnom." },
        { type: "h2", id: "zasto", text: "Zašto ti trebaju" },
        { type: "list", items: ["Neke velike trke traže određen broj bodova za prijavu.", "Bodovi su dobar putokaz kad biraš sledeći korak, od kratke ka dugoj trci.", "U kalendaru možeš da uključiš filter „samo ITRA bodovi“."] },
        { type: "cta", href: "/#all-races", label: "Otvori kalendar" },
      ],
    },
    en: {
      title: "What ITRA points are and why you collect them",
      excerpt: "Points from 0 to 6 say how hard a race is, and some big races ask for them when you sign up.",
      tag: "Guide",
      body: [
        { type: "p", text: "ITRA (the International Trail Running Association) gives each race it rates between 0 and 6 points. The longer the race and the more it climbs, the more points it carries." },
        { type: "h2", id: "how-they-work", text: "How they're worked out" },
        { type: "p", text: "The base is effort-km: the distance in kilometres, plus one kilometre for every 100 m of climb. A 30 km race with 1,500 m of climb counts like 45 km on the flat." },
        { type: "h2", id: "why", text: "Why you'd want them" },
        { type: "list", items: ["Some big races ask for a number of points to sign up.", "Points are a good guide to your next step, from a short race to a long one.", "In the calendar you can filter to races with ITRA points."] },
        { type: "cta", href: "/#all-races", label: "Open the calendar" },
      ],
    },
  },
  {
    slug: "race-fueling",
    date: "2026-11-20",
    coverRace: "jablanik-trail",
    sr: {
      title: "Kako da isplaniraš ishranu za trail trku",
      excerpt: "Ugljeni hidrati, tečnost i natrijum na sat, i zašto plan probaš na treningu, ne na trci.",
      tag: "Ishrana",
      body: [
        { type: "p", text: "Na trci dužoj od sat i po, ono što jedeš i piješ odlučuje kako se osećaš na kraju. Plan ishrane na stranici svake trke polazi od dužine, uspona i tvog tempa." },
        { type: "h2", id: "tri-broja", text: "Tri broja na sat" },
        { type: "list", items: ["Ugljeni hidrati: obično 60 do 90 g na sat, koliko ti stomak podnosi.", "Tečnost: zavisi od vremena i tvog znojenja, najčešće 400 do 800 ml na sat.", "Natrijum: da tečnost ostane u telu, posebno kad je toplo."] },
        { type: "h2", id: "proba", text: "Probaj na treningu" },
        { type: "p", text: "Stomak se navikava kao i noge. Isti gelovi i napici koje planiraš za trku treba da prođu kroz nekoliko dugih treninga. Ovo su opšte smernice, ne medicinski savet." },
        { type: "cta", href: "/", label: "Nađi trku i njen plan" },
      ],
    },
    en: {
      title: "How to plan your fuelling for a trail race",
      excerpt: "Carbs, fluid and sodium per hour, and why you rehearse the plan in training, not on race day.",
      tag: "Fuel",
      body: [
        { type: "p", text: "In a race longer than an hour and a half, what you eat and drink decides how you feel at the end. The fuel plan on every race page starts from the distance, the climb and your pace." },
        { type: "h2", id: "three-numbers", text: "Three numbers an hour" },
        { type: "list", items: ["Carbs: usually 60 to 90 g an hour, as much as your gut takes.", "Fluid: depends on the weather and how much you sweat, most often 400 to 800 ml an hour.", "Sodium: so the fluid stays in, especially when it's warm."] },
        { type: "h2", id: "rehearse", text: "Rehearse it in training" },
        { type: "p", text: "Your gut trains like your legs. The gels and drinks you plan for the race should go through a few long runs first. This is general guidance, not medical advice." },
        { type: "cta", href: "/", label: "Find a race and its plan" },
      ],
    },
  },
];

export function getPost(slug: string): Post | undefined {
  return posts.find((p) => p.slug === slug);
}

/** Newest first. */
export function sortedPosts(): Post[] {
  return [...posts].sort((a, b) => b.date.localeCompare(a.date));
}
