export type RegistrationMode = "external" | "mytrails" | "unannounced";

export type RegistrationSettings = {
  opens: string;
  closes: string;
};

export type PublishedRegistration = RegistrationSettings & {
  submissionId: string;
  courses: { id: string; name: string; km?: number; capacity: number | null }[];
};

export function registrationStatus(settings: RegistrationSettings, now = new Date()) {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Belgrade", dateStyle: "short" }).format(now);
  if (settings.opens && today < settings.opens) return "upcoming";
  if (settings.closes && today > settings.closes) return "closed";
  return "open";
}

export function validRegistrationDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date);
  return Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === date;
}
