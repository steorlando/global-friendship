"use client";
import { useState, type FormEvent } from "react";
import { useI18n } from "@/lib/i18n/provider";
import type { Catalog } from "@/lib/registration/validation";

export function CatalogEditor({ initial }: { initial: Catalog }) {
  const { t } = useI18n();
  const [catalog, setCatalog] = useState(initial);
  const [country, setCountry] = useState("Italy");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const input = "min-w-0 flex-1 rounded-lg border border-slate-300 p-2";
  async function save(
    e: FormEvent<HTMLFormElement>,
    kind: string,
    id?: string,
  ) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const label = String(data.get("label")).trim();
    setBusy(true);
    setStatus("");
    try {
      const res = await fetch("/api/admin/settings/registration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          id,
          country,
          label,
          enabled: !id || data.has("enabled"),
        }),
      });
      if (!res.ok) throw new Error();
      setCatalog(await res.json());
      if (kind === "country") setCountry(label);
      if (!id) form.reset();
      setStatus("participant.form.saveSuccess");
    } catch {
      setStatus("registration.catalogError");
    } finally {
      setBusy(false);
    }
  }
  function editor(kind: string, group?: Catalog["rome"][number]) {
    const label = t(
      kind === "rome"
        ? "registration.rome"
        : kind === "city"
          ? "participants.table.header.city"
          : "registration.country",
    );
    return (
      <form
        key={group?.group_id || kind}
        onSubmit={(e) => save(e, kind, group?.group_id)}
        className="flex flex-wrap items-center gap-2"
      >
        <input
          className={input}
          name="label"
          required
          maxLength={90}
          aria-label={label}
          placeholder={label}
          defaultValue={group?.label}
        />
        {group && (
          <label>
            <input
              type="checkbox"
              name="enabled"
              defaultChecked={group.enabled}
            />{" "}
            {t("registration.enabled")}
          </label>
        )}
        <button
          disabled={busy}
          className="rounded-lg bg-indigo-700 px-4 py-2 text-white"
        >
          {t(group ? "common.save" : "registration.add")}
        </button>
      </form>
    );
  }
  return (
    <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 text-sm">
      <h2 className="text-xl font-semibold">{t("registration.catalog")}</h2>
      <p>{t("registration.rules")}</p>
      {status && (
        <p role="status" className="sticky top-20 bg-indigo-50 p-3">
          {t(status)}
        </p>
      )}
      {editor("country")}
      <select
        aria-label={t("registration.country")}
        className={input}
        value={country}
        onChange={(e) => setCountry(e.target.value)}
      >
        {catalog.countries.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <p>
        {catalog.cities
          .filter((c) => c.country === country)
          .map((c) => c.city)
          .join(" · ") || "—"}
      </p>
      {editor("city")}
      <h3 className="text-lg font-semibold">{t("registration.rome")}</h3>
      {editor("rome")}
      {catalog.rome.map((group) => editor("rome", group))}
    </section>
  );
}
