"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { safePostLoginPath } from "@/lib/auth/post-login";

export function Login({ google, tours }: { google: boolean; tours: boolean }) {
  const { t, locale } = useI18n();
  const query = useSearchParams();
  const [step, setStep] = useState<"email" | "password" | "verify">("email");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(
    query.has("error") ? "access.error" : "",
  );
  const next = safePostLoginPath(query.get("next"), "partecipante");
  const input =
    "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base outline-indigo-600";
  const link =
    "text-sm font-semibold text-indigo-700 hover:underline disabled:opacity-50";

  async function account(action: string, fields: Record<string, string> = {}) {
    const response = await fetch("/api/auth/account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, email, locale, ...fields }),
    });
    if (!response.ok)
      throw new Error(
        response.status === 429
          ? "access.limited"
          : response.status === 403
            ? "access.codeError"
            : "access.error",
      );
    return response.json();
  }

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await task();
    } catch (e) {
      setMessage(
        e instanceof Error && e.message.startsWith("access.")
          ? e.message
          : "access.error",
      );
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    void run(async () => {
      if (step === "email") {
        setStep((await account("start")).step);
        return;
      }
      const password = String(form.get("password"));
      if (step === "verify") {
        if (
          password !== form.get("repeat") ||
          new TextEncoder().encode(password).length > 72
        )
          throw new Error("access.mismatch");
        await account("verify", { code: String(form.get("code")), password });
      }
      const { error } =
        await createSupabaseBrowserClient().auth.signInWithPassword({
          email: email.trim(),
          password,
        });
      if (error) throw new Error("access.invalid");
      window.location.replace(next || "/access");
    });
  }

  return (
    <div className="mx-auto grid min-h-[76vh] max-w-5xl items-center gap-8 px-5 py-10 md:grid-cols-2 md:gap-16">
      <section>
        <p className="text-sm font-bold uppercase tracking-[.2em] text-indigo-700">
          Global Friendship · 2027
        </p>
        <h2 className="mt-3 text-6xl font-bold tracking-tighter text-slate-950 md:text-8xl">
          Madrid<span className="text-orange-500">.</span>
        </h2>
        <p className="mt-4 text-2xl font-semibold text-slate-800">
          {t("edition.dates")}
        </p>
        <p className="mt-2 text-slate-600">{t("edition.stay")}</p>
        <p className="mt-6 max-w-md leading-7 text-slate-700">
          {t("access.portal")}
        </p>
        <Link
          href="/privacy"
          className="mt-3 inline-block text-sm font-medium text-indigo-700 underline underline-offset-4"
        >
          {t("privacy.title")}
        </Link>
      </section>
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-950">
          {t("access." + step)}
        </h2>
        <p className="my-4 text-sm leading-6 text-slate-600">
          {t("access." + step + "Hint")}
        </p>
        <form
          className="space-y-4 text-sm font-medium"
          onSubmit={submit}
          key={step}
        >
          <label className="block">
            {t("auth.login.email")}
            <input
              required
              autoComplete="username"
              type="email"
              name="email"
              readOnly={step !== "email"}
              value={email}
              className={input + " read-only:bg-slate-50"}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {step === "verify" && (
            <label className="block">
              {t("access.code")}
              <input
                className={input}
                name="code"
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{8}"
                required
              />
            </label>
          )}
          {step !== "email" && (
            <label className="block">
              {t("access.secret")}
              <input
                className={input}
                required
                name="password"
                type="password"
                minLength={step === "verify" ? 10 : 1}
                autoComplete={
                  step === "verify" ? "new-password" : "current-password"
                }
              />
            </label>
          )}
          {step === "verify" && (
            <label className="block">
              {t("access.repeat")}
              <input
                className={input}
                required
                name="repeat"
                type="password"
                minLength={10}
                autoComplete="new-password"
              />
            </label>
          )}
          {message && (
            <p role="status" className="text-rose-700">
              {t(message)}
            </p>
          )}
          <button
            disabled={busy}
            className="w-full rounded-xl bg-indigo-700 px-5 py-3 text-base font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
          >
            {t(busy ? "common.loading" : "access.continue")}
          </button>
        </form>
        {step !== "email" && (
          <div className="mt-4 flex flex-wrap justify-between gap-3">
            <button
              className={link}
              disabled={busy}
              onClick={() => {
                setStep("email");
                setMessage("");
              }}
            >
              {t("access.change")}
            </button>
            <button
              className={link}
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await account("recover");
                  setStep("verify");
                  setMessage("access.resent");
                })
              }
            >
              {t(step === "password" ? "access.forgot" : "access.again")}
            </button>
          </div>
        )}
        {google && (
          <button
            className="mt-5 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold hover:bg-slate-50"
            disabled={busy}
            onClick={() =>
              run(async () => {
                const { error } =
                  await createSupabaseBrowserClient().auth.signInWithOAuth({
                    provider: "google",
                    options: {
                      redirectTo: window.location.origin + "/auth/callback",
                      queryParams: { prompt: "select_account" },
                    },
                  });
                if (error) throw error;
              })
            }
          >
            {t("access.google")}
          </button>
        )}
        {tours && (
          <a
            className="mt-5 block text-center text-sm text-indigo-700 hover:underline"
            href="/tours"
          >
            {t("auth.login.viewTours")}
          </a>
        )}
      </section>
    </div>
  );
}
