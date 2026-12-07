"use client";

import { Column, Input, Table } from "@once-ui-system/core";
import { useId, useState, type ReactNode } from "react";
import { useI18n } from "../i18n/I18nProvider";
import { plural } from "../i18n";

export type DashboardRow = { id: string; search: string; cells: ReactNode[] };

export function DashboardTable({ title, headers, rows }: { title: string; headers: string[]; rows: DashboardRow[] }) {
  const { lang, t } = useI18n();
  const [query, setQuery] = useState("");
  const id = useId();
  const needle = query.trim().toLocaleLowerCase(lang);
  return (
    <Column gap="12" fillWidth>
      <Input id={id} label={t.search.open + " · " + title} type="search" value={query} onValueChange={setQuery} />
      <Table<DashboardRow> key={needle} aria-label={title} getRowId={row => row.id}
        rows={rows.filter(row => row.search.toLocaleLowerCase(lang).includes(needle))}
        columns={headers.map((header, index) => ({ key: String(index), header, cell: row => row.cells[index] }))}
        paginated defaultPerPage={10} labels={{ ...t.table, results: n => plural(lang, n, t.table.results) }} />
    </Column>
  );
}
