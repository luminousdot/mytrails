import { Card, Column, Grid, Heading, Media, Row, Text } from "@once-ui-system/core";
import type { Metadata } from "next";
import { PageIntro } from "../../../components/organizer/PageIntro";
import { TopBar } from "../../../components/TopBar";
import { seriesName } from "../../../lib/race-utils";
import { getAllSeries, getSeriesDetail } from "../../../lib/series";
import { fill, localePath, plural } from "../../../i18n";
import { pageLang } from "../../../i18n/server";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.series.title, description: t.series.indexLead };
}

export default async function SeriesIndex({ params }: Props) {
  const { lang, t } = await pageLang(params);
  const s = t.series;
  const all = await getAllSeries();
  const details = (await Promise.all(all.map((x) => getSeriesDetail(x.slug)))).filter((d) => d !== null)
    // The biggest series first: they are the ones most runners follow.
    .sort((a, b) => b.races.length - a.races.length || a.series.title.localeCompare(b.series.title));

  return (
    <>
      <TopBar />
      <Column as="main" id="main" fillWidth horizontal="center" paddingX="24" paddingTop="32" paddingBottom="80">
        <Column maxWidth="l" gap="40" fillWidth>
          <PageIntro
            crumbs={[{ label: t.common.allRaces, href: localePath(lang, "/") }, { label: s.title }]}
            title={s.title}
            lead={s.indexLead}
          />
          <Grid columns="3" gap="16" m={{ columns: "2" }} s={{ columns: "1" }}>
            {details.map(({ series, races }) => {
              const name = seriesName(series.title);
              return (
                <Card key={series.slug} href={localePath(lang, `/series/${series.slug}`)} direction="column" padding="20" gap="16" radius="l" fillWidth fillHeight>
                  <Row gap="16" vertical="center">
                    {series.logo_url && (
                      <Column width="56px" height="56px" radius="m" border overflow="hidden" padding="4" horizontal="center" vertical="center" style={{ backgroundColor: "white" }}>
                        <Media src={series.logo_url} alt={fill(s.logoAlt, { name: name.long })} aspectRatio="1 / 1" objectFit="contain" unoptimized />
                      </Column>
                    )}
                    <Column gap="2" minWidth="0">
                      <Heading as="h2" textVariant="heading-strong-m">
                        {name.short}
                      </Heading>
                      {name.long !== name.short && (
                        <Text textVariant="body-default-s" onBackground="neutral-weak" wrap="pretty">
                          {name.long}
                        </Text>
                      )}
                    </Column>
                  </Row>
                  <Text textVariant="body-default-s" onBackground="neutral-medium">
                    {plural(lang, races.length, t.common.races)}
                  </Text>
                </Card>
              );
            })}
          </Grid>
        </Column>
      </Column>
    </>
  );
}
