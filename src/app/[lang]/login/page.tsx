import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "../../../components/auth/LoginForm";
import { TopBar } from "../../../components/TopBar";
import { pageLang } from "../../../i18n/server";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await pageLang(params);
  return { title: t.auth.title, robots: { index: false, follow: false } };
}

export default async function LoginPage({ params }: Props) {
  await pageLang(params);
  return (
    <>
      <TopBar />
      {/* The form reads ?next= from the address, which is only known at request time. */}
      <Suspense fallback={null}>
        <LoginForm
          dev={process.env.NODE_ENV !== "production"}
          strava={!!(process.env.STRAVA_CLIENT_ID && process.env.STRAVA_CLIENT_SECRET)}
          google={!!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)}
        />
      </Suspense>
    </>
  );
}
