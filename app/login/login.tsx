"use client";
import Link from "next/link";
import Image from "next/image";
import { useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  ENTRY_COOKIE,
  entryDestination,
  safePostLoginPath,
} from "@/lib/auth/post-login";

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
  const [register, setRegister] = useState(
    !next && !query.has("redirectedFrom"),
  );
  const intent = register ? "register" : next ? "tours" : "access";
  const heading = useRef<HTMLHeadingElement>(null);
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
      window.location.replace(entryDestination(intent));
    });
  }

  return (
    <div className="bg-[#f5f6ff]">
      <div className="mx-auto grid min-h-[calc(100svh-106px)] max-w-6xl items-center gap-5 px-4 py-5 sm:px-7 md:grid-cols-[1fr_1.16fr] md:gap-8 md:py-9 lg:gap-16 lg:px-10">
        <section className="relative min-w-0 px-1 md:px-0">
          <p className="text-xs font-bold tracking-wide text-indigo-700 md:text-base">
            {t("edition.meeting")}
          </p>
          <h2 className="relative mt-1 text-[2.75rem] font-bold leading-none tracking-[-.065em] text-indigo-950 md:mt-3 md:text-7xl lg:text-8xl">
            Madrid<span className="text-orange-500">.</span>
            <Image
              alt=""
              src="/madrid.svg"
              width={480}
              height={200}
              className="absolute top-0 right-0 hidden w-[33%] max-w-36 min-[360px]:block md:hidden"
            />
          </h2>
          <p className="mt-1 text-lg font-semibold tracking-tight text-indigo-950 md:mt-4 md:text-2xl">
            {t("edition.dates")}
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-600 md:mt-2 md:text-base">
            {t("edition.stay")}
          </p>
          <Image
            alt=""
            src="/madrid.svg"
            width={480}
            height={200}
            priority
            className="mt-3 hidden w-full md:block"
          />
          <Link
            href="/privacy"
            className="mt-5 hidden text-sm font-medium text-indigo-700 underline underline-offset-4 md:inline-block"
          >
            {t("privacy.title")}
          </Link>
        </section>
        <section className="min-w-0 overflow-hidden rounded-3xl border border-indigo-100 bg-white shadow-[0_12px_42px_-18px_rgba(38,33,102,0.22)]">
          <div className="p-5 sm:p-7 lg:px-9 lg:py-8">
            <h2
              ref={heading}
              tabIndex={-1}
              className="scroll-mt-24 text-[clamp(1.375rem,7vw,1.65rem)] font-bold leading-tight tracking-tight text-indigo-950 outline-none lg:text-[2rem]"
            >
              {t(
                step === "email"
                  ? register
                    ? "entry.join"
                    : "entry.signIn"
                  : "access." + step,
              )}
            </h2>
            {step === "email" && register ? (
              <div className="mt-3 mb-5 space-y-2 text-sm leading-5 text-slate-600 sm:leading-6">
                <p>
                  <strong className="font-semibold text-slate-900">
                    {t("entry.new")}
                  </strong>{" "}
                  {t("entry.newHint")}
                </p>
                <p>
                  <strong className="font-semibold text-slate-900">
                    {t("entry.returning")}
                  </strong>{" "}
                  {t("entry.returningHint")}
                </p>
              </div>
            ) : (
              <p className="my-4 text-sm leading-6 text-slate-600">
                {t(
                  step === "email"
                    ? "entry.signInHint"
                    : "access." + step + "Hint",
                )}
              </p>
            )}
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
                  placeholder={t("auth.login.emailPlaceholder")}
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
                className="flex min-h-13 w-full items-center justify-center gap-3 rounded-xl bg-indigo-700 px-4 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-indigo-800 disabled:opacity-60"
              >
                {t(
                  busy
                    ? "common.loading"
                    : register
                      ? step === "email"
                        ? "entry.start"
                        : "entry.resume"
                      : "entry.login",
                )}
                <svg
                  aria-hidden="true"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="shrink-0"
                >
                  <path d="M4 12h16m-7-7 7 7-7 7" />
                </svg>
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
                className="mt-3 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold hover:bg-slate-50"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    document.cookie = `${ENTRY_COOKIE}=${intent}; Path=/auth/callback; Max-Age=600; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`;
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
          </div>
          <div className="border-t border-indigo-100 bg-indigo-50/60 px-5 py-4 text-center text-sm text-slate-700">
            <p>{t(register ? "entry.already" : "entry.notYet")}</p>
            <button
              type="button"
              disabled={busy}
              className="mt-1 min-h-8 font-bold text-indigo-700 underline underline-offset-4 hover:text-indigo-950 disabled:opacity-50"
              onClick={() => {
                setRegister(!register);
                setStep("email");
                setMessage("");
                heading.current?.focus({ preventScroll: true });
                heading.current?.scrollIntoView({ block: "nearest" });
              }}
            >
              {t(register ? "entry.open" : "entry.join")}
            </button>
          </div>
        </section>
        <Link
          href="/privacy"
          className="text-center text-sm text-indigo-700 underline underline-offset-4 md:hidden"
        >
          {t("privacy.title")}
        </Link>
      </div>
    </div>
  );
}
