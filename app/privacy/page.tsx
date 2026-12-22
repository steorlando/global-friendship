import Link from "next/link";
import { getServerTranslator } from "@/lib/i18n/server";

export default async function PrivacyPage() {
  const { t } = await getServerTranslator();

  return (
    <article className="mx-auto max-w-2xl space-y-5 px-5 py-12 leading-7">
      <p className="text-sm font-bold uppercase tracking-widest text-indigo-700">
        Global Friendship
      </p>
      <h1 className="text-3xl font-semibold tracking-tight text-slate-950">
        {t("privacy.title")}
      </h1>
      <p>{t("privacy.account")}</p>
      <h2 className="text-xl font-semibold text-slate-950">
        {t("privacy.googleTitle")}
      </h2>
      <p>{t("privacy.google")}</p>
      <p>
        <a
          href="https://www.iubenda.com/privacy-policy/59338647/full-legal"
          className="font-semibold text-indigo-700 underline underline-offset-4"
        >
          {t("privacy.full")}
        </a>
      </p>
      <p>
        {t("privacy.requests")}{" "}
        <a href="mailto:europeanyouthmeeting@gmail.com" className="break-all underline">
          europeanyouthmeeting@gmail.com
        </a>
      </p>
      <Link href="/" className="inline-block font-medium text-indigo-700 hover:underline">
        {t("access.area")}
      </Link>
    </article>
  );
}
