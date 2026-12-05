"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { toDate } from "../lib/race-utils";
import type { Race } from "../lib/types";
import { RaceAgenda } from "./RaceAgenda";

export function RaceCalendar({ races }: { races: Race[] }) {
  const country = useSearchParams().get("country");
  const [date, setDate] = useState(() => races[0] ? toDate(races[0].date_start) : new Date());
  const filtered = country ? races.filter((race) => race.country === country) : races;
  return <RaceAgenda races={filtered} date={date} onDateChange={setDate} />;
}
