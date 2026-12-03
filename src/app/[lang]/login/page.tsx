import type { Metadata } from "next";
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
      <LoginForm dev={process.env.NODE_ENV !== "production"} />
    </>
  );
}
