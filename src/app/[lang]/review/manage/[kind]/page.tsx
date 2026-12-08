import { createHash } from "node:crypto";
import { connection } from "next/server";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Button, Column, Heading, Row, SmartLink } from "@once-ui-system/core";
import { RaceCover } from "../../../../../components/RaceCover";
import type { Race } from "../../../../../lib/types";
import { DashboardTable } from "../../../../../components/DashboardTable";
import { localePath } from "../../../../../i18n";
import { pageLang } from "../../../../../i18n/server";
import { requireSuperadmin } from "../../../../../lib/auth/session";
import { getAuth } from "../../../../../lib/auth/server";
import { listSubmissions } from "../../../../../lib/organizer";
import { deletePublishedRace, hideRace } from "../../../../../lib/organizer";
import { getRaces } from "../../../../../lib/races";
import { readDoc, writeDoc } from "../../../../../lib/store";

type Props = {params: Promise<{lang:string; kind:string}>};
type Item = {id:string; name:string; detail:string; href?:string; race?:Race};

async function accounts(): Promise<Item[]> {
  const {adapter} = await (await getAuth()).$context;
  const items: Item[] = [];
  for (;;) {
    const users = await adapter.findMany<{id:string; name:string; email:string}>({
      model:"user", select:["id","name","email"], limit:200, offset:items.length, sortBy:{field:"id",direction:"asc"},
    });
    items.push(...users.map(u=>({id:u.id,name:u.name || u.email,detail:u.email})));
    if (users.length < 200) return items;
  }
}

export default function Page(props: Props) {
  return <Suspense fallback={null}><Directory {...props}/></Suspense>;
}

async function Directory({params}: Props) {
  await connection();
  const {lang} = await pageLang(params);
  const {kind} = await params;
  if (!["races","users","organizers"].includes(kind)) notFound();
  const path = localePath(lang,"/review/manage/"+kind);
  await requireSuperadmin(lang,path);
  const sr = lang === "sr";
  let items: Item[];
  let title: string;
  if (kind === "races") {
    title = sr ? "Sve trke" : "All races";
    items = (await getRaces()).races.map(r=>({id:r.id,name:r.name,race:r,detail:[r.city,r.country].filter(Boolean).join(", "),href:localePath(lang,"/races/"+r.slug)}));
  } else if (kind === "users") {
    title = sr ? "Korisnici" : "Users";
    items = await accounts();
  } else {
    title = sr ? "Organizatori" : "Organizers";
    const organizers = new Map<string,Item>();
    for (const submission of await listSubmissions()) {
      const {name,email} = submission.organizer;
      const id = submission.organizer_user_id || email.trim().toLowerCase();
      if (!organizers.has(id)) organizers.set(id,{id,name,detail:email,href:localePath(lang,"/review/"+submission.id)});
    }
    items = [...organizers.values()];
  }
  const rows = await Promise.all(items.map(async item=>{
    const key = "review-flags/"+kind+"/"+createHash("sha256").update(item.id).digest("hex");
    const flagged = await readDoc(key,false);
    async function update() {
      "use server";
      await requireSuperadmin(lang,path);
      await writeDoc(key,!flagged);
      revalidatePath(path);
    }

    // Race-specific actions: Edit and Delete
    let raceActions: React.ReactNode = null;
    if (kind === "races" && item.race) {
      const race = item.race;
      const isOrganiser = race.source === "organiser";
      async function deleteRace() {
        "use server";
        await requireSuperadmin(lang, path);
        if (isOrganiser) {
          await deletePublishedRace(race.id);
        } else {
          await hideRace(race.id);
        }
        revalidatePath(path);
        revalidatePath(localePath(lang, "/"));
      }
      raceActions = (
        <Row gap="8" wrap>
          <Button
            size="s"
            variant="secondary"
            href={localePath(lang, `/organizers/claim/${race.slug}`)}
          >
            {sr ? "Uredi" : "Edit"}
          </Button>
          <form action={deleteRace}>
            <Button type="submit" size="s" variant="secondary">
              {isOrganiser ? (sr ? "Obriši" : "Delete") : (sr ? "Sakrij" : "Hide")}
            </Button>
          </form>
        </Row>
      );
    }

    const status = flagged ? (sr ? "Za proveru" : "Flagged") : (sr ? "Bez oznake" : "Unflagged");
    const cover = item.race && <Column fillWidth height="128" overflow="hidden" radius="m"><RaceCover race={item.race} /></Column>;
    return {id:item.id,cover,search:[item.name,item.detail,status].join(" "),cells:[
      item.href ? <SmartLink key="name" href={item.href}>{item.name}</SmartLink> : item.name,
      item.detail,
      status,
      <Column key="actions" gap="8">
        {kind === "races" ? raceActions : (
          <form action={update}>
            <Button type="submit" size="s" variant="secondary">
              {flagged ? (sr ? "Ukloni oznaku" : "Clear flag") : (sr ? "Označi za proveru" : "Flag for review")}
            </Button>
          </form>
        )}
        {kind === "races" && (
          <form action={update}>
            <Button type="submit" size="s" variant="ghost">
              {flagged ? (sr ? "Ukloni oznaku" : "Clear flag") : (sr ? "Označi za proveru" : "Flag for review")}
            </Button>
          </form>
        )}
      </Column>
    ]};
  }));
  return <Column gap="20" fillWidth><Heading as="h1" textVariant="display-strong-xs">{title}</Heading><DashboardTable cardView title={title}
    headers={[sr?"Naziv":"Name",kind==="races"?(sr?"Mesto":"Location"):"Email","Status",sr?"Radnja":"Action"]} rows={rows}/></Column>;
}
