"use client";

import { Button, Column, Grid, Input, Row, SegmentedControl, Table, Text } from "@once-ui-system/core";
import { useId, useState, type ReactNode } from "react";
import { useI18n } from "../i18n/I18nProvider";
import { plural } from "../i18n";

export type DashboardRow = { id: string; search: string; cells: ReactNode[]; cover?: ReactNode };

export function DashboardTable({ title, headers, rows, cardView = false }: { title: string; headers: string[]; rows: DashboardRow[]; cardView?: boolean }) {
  const { lang, t } = useI18n();
  const [query, setQuery] = useState("");
  const [showCards, setShowCards] = useState(false);
  const [page, setPage] = useState(0);
  const id = useId();
  const needle = query.trim().toLocaleLowerCase(lang);
  const matches = rows.filter(row => row.search.toLocaleLowerCase(lang).includes(needle));
  const pageSize = 10;
  const lastPage = Math.max(0, Math.ceil(matches.length / pageSize) - 1);
  const currentPage = Math.min(page, lastPage);
  return (
    <Column gap="12" fillWidth>
      <Input id={id} className="interactive-field" focusRing label={t.search.open + " · " + title} type="search" value={query} onValueChange={value => { setQuery(value); setPage(0); }} />
      {cardView && (
        <Row>
          <SegmentedControl
            aria-label={t.filters.view}
            fillWidth={false}
            sliding={false}
            value={showCards ? "cards" : "list"}
            onValueChange={(v) => setShowCards(v === "cards")}
            buttons={[
              { value: "list", label: t.filters.list, prefixIcon: "list", size: "m" },
              { value: "cards", label: t.filters.cards, prefixIcon: "grid", size: "m" },
            ]}
          />
        </Row>
      )}
      {cardView && showCards ? (
        matches.length === 0 ? <Text role="status">{t.table.noResults}</Text> : <>
          <Grid columns="3" m={{ columns: "2" }} s={{ columns: "1" }} gap="12">
            {matches.slice(currentPage * pageSize, (currentPage + 1) * pageSize).map(({ id, cells, cover }) => (
              <Column as="article" key={id} minWidth="0" background="surface" border radius="l" padding="20" gap="12" s={{ padding: "16" }}
                style={{ overflowWrap: "anywhere" }}>
                {cover}
                <Column textVariant="heading-strong-m">{cells[0]}</Column>
                {cells[1] != null && <Column onBackground="neutral-weak" textVariant="body-default-s">{cells[1]}</Column>}
                {cells[2] != null && <Column textVariant="label-default-s">{cells[2]}</Column>}
                {cells[3]}
              </Column>
            ))}
          </Grid>
          {lastPage > 0 && (
            <Row as="nav" aria-label={t.table.pagination} gap="8" vertical="center" wrap>
              <Button size="m" variant="secondary" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>{t.table.previous}</Button>
              <Text aria-live="polite">{currentPage + 1} / {lastPage + 1}</Text>
              <Button size="m" variant="secondary" disabled={currentPage === lastPage} onClick={() => setPage(currentPage + 1)}>{t.table.next}</Button>
            </Row>
          )}
        </>
      ) : <Table<DashboardRow> key={needle} aria-label={title} getRowId={row => row.id}
        rows={matches}
        columns={headers.map((header, index) => ({ key: String(index), header, cell: row => row.cells[index] }))}
        paginated defaultPerPage={10} labels={{ ...t.table, results: n => plural(lang, n, t.table.results) }} />}
    </Column>
  );
}
