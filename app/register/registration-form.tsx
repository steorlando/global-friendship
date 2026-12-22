"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n/provider";
import {
  ALLOGGIO_OPTIONS,
  ARRIVAL_DATE_MIN,
  ARRIVAL_DATE_MAX,
  DEPARTURE_DATE_MIN,
  DEPARTURE_DATE_MAX,
  DIFFICOLTA_ACCESSIBILITA_OPTIONS,
  ESIGENZE_ALIMENTARI_OPTIONS,
  HOST_CITY_PRESENCE_OPTIONS,
  OPERATOR_ACCOMMODATION_PREFERENCE_OPTIONS,
  REGISTRATION_TYPE_OPTIONS,
  isOperatorRegistrationType,
  parseStoredDifficoltaAccessibilita,
} from "@/lib/partecipante/constants";
import {
  BAND_ROLES,
  SOCIAL_MEDIA_TASKS,
  STAFF_AREAS,
} from "@/lib/partecipante/staff-availability";
import nationalities from "@/lib/registration/nationalities.json";
import type { Catalog, DocumentDraft } from "@/lib/registration/validation";
import { DocumentFields } from "./document-fields";

type Preferences = {
  areas?: string[] | null;
  band_role: string | null;
  band_instrument: string | null;
  social_media_tasks?: string[] | null;
  social_media_other: string | null;
};
type Profile = {
  id: string;
  nome: string;
  cognome: string;
  data_nascita: string | null;
  luogo_nascita: string | null;
  sesso: string | null;
  telefono: string | null;
  nazione: string | null;
  paese_residenza: string | null;
  città: string | null;
  rome_group_id: string | null;
  esigenze_alimentari: string | null;
  allergie: string | null;
  disabilita_accessibilita: boolean | null;
  difficolta_accessibilita: string | null;
  staff_preferences: Preferences | null;
  source_edition: number | null;
};
const input =
  "mt-1.5 block min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-base font-normal text-slate-950 outline-indigo-600";
const field = "block min-w-0 text-sm font-medium";
const grid = "grid gap-4 sm:grid-cols-2";
const button =
  "rounded-xl bg-indigo-700 px-6 py-3 font-semibold text-white hover:bg-indigo-800 disabled:opacity-60";
const card =
  "space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7";
const tick = "mt-0.5 h-5 w-5 shrink-0 accent-indigo-700";

function useSave() {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/registration", { method: "POST", body });
      if (res.status === 401) {
        window.location.assign("/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "participant.form.saveError");
        return;
      }
      if (data.person)
        window.location.replace(
          "/register?person=" + encodeURIComponent(data.person),
        );
      else {
        try {
          window.localStorage.setItem("gf_participant_id", data.id);
        } catch {}
        window.location.replace("/dashboard/partecipante?registered=1");
      }
    } catch {
      setError("participant.form.saveError");
    } finally {
      setBusy(false);
    }
  }
  return {
    submit,
    busy,
    notice: error && (
      <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
        {t(error)}
      </p>
    ),
  };
}
function Names({ profile }: { profile?: Profile }) {
  const { t } = useI18n();
  return (
    <>
      {(["name", "surname"] as const).map((key) => (
        <label key={key} className={field}>
          {t("participant.form." + key)}
          <input
            required
            name={key}
            className={input}
            maxLength={120}
            defaultValue={key === "name" ? profile?.nome : profile?.cognome}
            autoComplete={key === "name" ? "given-name" : "family-name"}
          />
        </label>
      ))}
    </>
  );
}
export function AccountForm({ email }: { email: string }) {
  const { t } = useI18n();
  const { submit, notice, busy } = useSave();
  return (
    <form className={card} onSubmit={submit}>
      <h2 className="text-2xl font-bold text-slate-950">
        {t("registration.create")}
      </h2>
      <input type="hidden" name="action" value="person" />
      <label className={field}>
        {t("auth.login.email")}
        <input className={input} value={email} readOnly />
      </label>
      <Names />
      {notice}
      <button disabled={busy} className={button}>
        {t("access.continue")}
      </button>
    </form>
  );
}
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={card}>
      <h3 className="text-xl font-semibold tracking-tight text-slate-950">
        {title}
      </h3>
      {children}
    </section>
  );
}
function Staff({ previous }: { previous: Preferences | null }) {
  const { t } = useI18n();
  const [enabled, setEnabled] = useState(false);
  const previousAreas = Array.isArray(previous?.areas) ? previous.areas : [];
  const previousTasks = Array.isArray(previous?.social_media_tasks)
    ? previous.social_media_tasks
    : [];
  const [areas, setAreas] = useState(previousAreas);
  const [role, setRole] = useState(previous?.band_role);
  const [other, setOther] = useState(previousTasks.includes("other"));
  return (
    <Section title={t("participant.staff.title")}>
      {previous && (
        <div className="rounded-lg bg-indigo-50 p-4 text-sm">
          <strong>Budapest 2026</strong>
          <p>
            {previousAreas
              .map((a) => t("participant.staff.area." + a))
              .join(" · ")}
          </p>
          <p>
            {[
              previous.band_role &&
                t("participant.staff.band." + previous.band_role),
              previous.band_instrument,
              ...previousTasks.map((s) =>
                t("participant.staff.social." + s),
              ),
              previous.social_media_other,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      )}
      <label className="flex items-start gap-3 font-medium">
        <input
          type="checkbox"
          className={tick}
          name="staff"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
        />
        {t(previous ? "registration.confirmStaff" : "registration.help")}
      </label>
      <p className="text-sm text-slate-600">{t("registration.later")}</p>
      {enabled && (
        <>
          <div className={grid}>
            {STAFF_AREAS.map((area) => (
              <label className="flex gap-2" key={area}>
                <input
                  type="checkbox"
                  className={tick}
                  name="areas"
                  value={area}
                  checked={areas.includes(area)}
                  onChange={(e) =>
                    setAreas(
                      e.target.checked
                        ? [...areas, area]
                        : areas.filter((a) => a !== area),
                    )
                  }
                />
                {t("participant.staff.area." + area)}
              </label>
            ))}
          </div>
          {areas.includes("band") && (
            <fieldset className="space-y-2">
              <legend className="font-medium">
                {t("participant.staff.bandQuestion")}
              </legend>
              {BAND_ROLES.map((r) => (
                <label key={r} className="flex gap-2">
                  <input
                    className={tick}
                    type="radio"
                    name="bandRole"
                    value={r}
                    required
                    checked={role === r}
                    onChange={() => setRole(r)}
                  />
                  {t("participant.staff.band." + r)}
                </label>
              ))}
              {role === "instrument" && (
                <label className={field}>
                  {t("participant.staff.instrumentQuestion")}
                  <input
                    name="instrument"
                    className={input}
                    maxLength={120}
                    required
                    defaultValue={previous?.band_instrument || ""}
                  />
                </label>
              )}
            </fieldset>
          )}
          {areas.includes("social_media") && (
            <fieldset className="space-y-2">
              <legend className="font-medium">
                {t("participant.staff.socialQuestion")}
              </legend>
              {SOCIAL_MEDIA_TASKS.map((task) => (
                <label className="flex gap-2" key={task}>
                  <input
                    name="social"
                    type="checkbox"
                    className={tick}
                    value={task}
                    defaultChecked={previousTasks.includes(task)}
                    onChange={(e) => {
                      if (task === "other") setOther(e.target.checked);
                    }}
                  />
                  {t("participant.staff.social." + task)}
                </label>
              ))}
              {other && (
                <label className={field}>
                  {t("participant.staff.socialOtherQuestion")}
                  <input
                    name="socialOther"
                    className={input}
                    required
                    maxLength={500}
                    defaultValue={previous?.social_media_other || ""}
                  />
                </label>
              )}
            </fieldset>
          )}
        </>
      )}
    </Section>
  );
}
export function RegistrationForm({
  profile: p,
  email,
  catalog,
  documentDraft,
}: {
  profile: Profile;
  email: string;
  catalog: Catalog;
  documentDraft: DocumentDraft;
}) {
  const { t } = useI18n();
  const { submit, notice, busy } = useSave();
  const initialCountry = catalog.countries.includes(p.paese_residenza || "")
    ? p.paese_residenza || ""
    : "";
  const [country, setCountry] = useState(initialCountry);
  const [city, setCity] = useState(
    p.città && initialCountry
      ? catalog.cities.find(
          (c) =>
            c.country === initialCountry &&
            c.city.toLowerCase() === p.città?.trim().toLowerCase(),
        )?.city || "__other"
      : "",
  );
  const cities = catalog.cities
    .filter((c) => c.country === country)
    .map((c) => c.city);
  const [type, setType] = useState("");
  const [stay, setStay] = useState("");
  const [entire, setEntire] = useState("");
  const [needs, setNeeds] = useState(
    p.disabilita_accessibilita == null
      ? ""
      : p.disabilita_accessibilita
        ? "yes"
        : "no",
  );
  const food = (p.esigenze_alimentari || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const [otherFood, setOtherFood] = useState(food.includes("Other"));
  const accessibility = parseStoredDifficoltaAccessibilita(
    p.difficolta_accessibilita,
  );
  const host = city === "Madrid" && country === "Spain";
  function options(values: readonly string[], labels?: string[]) {
    return (
      <>
        <option value="">{t("common.select")}</option>
        {values.map((v, i) => (
          <option key={v} value={v}>
            {labels?.[i] ?? v}
          </option>
        ))}
      </>
    );
  }
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <p className="font-semibold text-indigo-700">
        Madrid 2027 · {t("edition.dates")}
      </p>
      <h2 className="my-2 text-3xl font-bold tracking-tight text-slate-950">
        {t("registration.join")}
      </h2>
      <p className="mb-6 text-slate-600">
        {p.source_edition ? t("registration.returning") : email}
      </p>
      <form className="space-y-5" onSubmit={submit}>
        <input type="hidden" name="person" value={p.id} />
        <Section title={t("registration.details")}>
          <p className="text-sm">{email}</p>
          <div className={grid}>
            <Names profile={p} />
            <label className={field}>
              {t("participant.form.dateOfBirth")}
              <input
                className={input}
                name="birth"
                type="date"
                autoComplete="bday"
                max={new Date().toISOString().slice(0, 10)}
                required
                defaultValue={p.data_nascita || ""}
              />
            </label>
            <label className={field}>
              {t("registration.birthPlace")}
              <input
                name="birthPlace"
                className={input}
                maxLength={120}
                defaultValue={p.luogo_nascita || ""}
              />
            </label>
            <label className={field}>
              {t("registration.sex")}
              <select
                className={input}
                name="sex"
                required
                defaultValue={p.sesso || ""}
              >
                {options(
                  ["Male", "Female"],
                  [t("registration.male"), t("registration.female")],
                )}
              </select>
            </label>
            <label className={field}>
              {t("participant.form.nationality")}
              <select
                className={input}
                name="nationality"
                required
                defaultValue={p.nazione || ""}
              >
                {options(nationalities)}
              </select>
            </label>
            <label className={field}>
              {t("participants.table.phone")}
              <input
                type="tel"
                name="phone"
                className={input}
                required
                autoComplete="tel"
                maxLength={120}
                defaultValue={p.telefono || ""}
              />
            </label>
            <label className={field}>
              {t("participants.table.header.registrationType")}
              <select
                className={input}
                name="type"
                required
                value={type}
                onChange={(e) => setType(e.target.value)}
              >
                {options(REGISTRATION_TYPE_OPTIONS)}
              </select>
            </label>
          </div>
        </Section>
        <Section title={t("registration.community")}>
          <p className="text-sm text-slate-600">{t("registration.cityHint")}</p>
          <div className={grid}>
            <label className={field}>
              {t("registration.country")}
              <select
                name="country"
                className={input}
                required
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value);
                  setCity("");
                }}
              >
                {options(catalog.countries)}
              </select>
            </label>
            <label className={field}>
              {t("participants.table.header.city")}
              <select
                name="city"
                className={input}
                required
                disabled={!country}
                value={city}
                onChange={(e) => setCity(e.target.value)}
              >
                {options(cities)}
                <option value="__other">
                  {t("participant.option.dietary.other")}
                </option>
              </select>
            </label>
            {city === "__other" && (
              <label className={field}>
                {t("participants.table.header.city")}
                <input
                  name="otherCity"
                  className={input}
                  maxLength={90}
                  required
                  defaultValue={country === initialCountry ? p.città || "" : ""}
                />
              </label>
            )}
            {city === "Roma" && country === "Italy" && (
              <label className={field}>
                {t("registration.rome")}
                <select
                  name="rome"
                  className={input}
                  required
                  defaultValue={p.rome_group_id || ""}
                >
                  {options(
                    catalog.rome.map((g) => g.group_id),
                    catalog.rome.map((g) => g.label),
                  )}
                </select>
              </label>
            )}
            <label className={field}>
              {t("registration.leader")}
              <input name="leader" className={input} maxLength={120} required />
            </label>
          </div>
        </Section>
        <Section
          title={
            host
              ? t("participant.form.hostCity.sectionTitle")
              : t("registration.stay")
          }
        >
          {host ? (
            <>
              <label className={field}>
                {t("participant.form.hostCity.entireEventLabel")}
                <select
                  className={input}
                  name="entire"
                  required
                  value={entire}
                  onChange={(e) => setEntire(e.target.value)}
                >
                  {options(
                    ["yes", "no"],
                    [
                      t("participant.form.hostCity.optionYes"),
                      t("participant.form.hostCity.optionNo"),
                    ],
                  )}
                </select>
              </label>
              {entire === "no" && (
                <div className={grid}>
                  {HOST_CITY_PRESENCE_OPTIONS.map((m) => (
                    <label className="flex gap-2 text-sm" key={m}>
                      <input
                        className={tick}
                        type="checkbox"
                        name="moments"
                        value={m}
                      />
                      {m}
                    </label>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <p className="text-sm">{t("edition.stay")}</p>
              <div className={grid}>
                <label className={field}>
                  {t("participant.form.arrivalDate")}
                  <input
                    className={input}
                    name="arrival"
                    type="date"
                    required
                    min={ARRIVAL_DATE_MIN}
                    max={ARRIVAL_DATE_MAX}
                  />
                </label>
                <label className={field}>
                  {t("participant.form.departureDate")}
                  <input
                    className={input}
                    name="departure"
                    type="date"
                    required
                    min={DEPARTURE_DATE_MIN}
                    max={DEPARTURE_DATE_MAX}
                  />
                </label>
              </div>
              <label className={field}>
                {t("participant.form.accommodation")}
                <select
                  name="stay"
                  required
                  className={input}
                  value={stay}
                  onChange={(e) => setStay(e.target.value)}
                >
                  {options(ALLOGGIO_OPTIONS, [
                    t("registration.own"),
                    t("registration.provided"),
                  ])}
                </select>
              </label>
              {isOperatorRegistrationType(type) &&
                stay === ALLOGGIO_OPTIONS[1] && (
                  <label className={field}>
                    {t("operatorAccommodationPreference.label")}
                    <select className={input} name="operator" required>
                      {options(OPERATOR_ACCOMMODATION_PREFERENCE_OPTIONS, [
                        t(
                          "operatorAccommodationPreference.option.hostelWithGroup",
                        ),
                        "Hotel",
                      ])}
                    </select>
                  </label>
                )}
            </>
          )}
        </Section>
        <Section title={t("registration.needs")}>
          <fieldset>
            <legend className="mb-3 font-medium">
              {t("participant.form.dietaryRequirements")}
            </legend>
            <div className={grid}>
              {ESIGENZE_ALIMENTARI_OPTIONS.map((item, i) => (
                <label className="flex gap-2" key={item}>
                  <input
                    className={tick}
                    name="food"
                    type="checkbox"
                    value={item}
                    defaultChecked={food.includes(item)}
                    onChange={(e) => {
                      if (item === "Other") setOtherFood(e.target.checked);
                    }}
                  />
                  {t(
                    "participant.option.dietary." +
                      ["vegetarian", "vegan", "noPork", "other"][i],
                  )}
                </label>
              ))}
            </div>
            {otherFood && (
              <input
                aria-label={t("participant.option.dietary.other")}
                name="foodDetails"
                className={input}
                maxLength={400}
                defaultValue={food
                  .filter(
                    (f) => !ESIGENZE_ALIMENTARI_OPTIONS.some((x) => x === f),
                  )
                  .join(", ")}
              />
            )}
          </fieldset>
          <label className={field}>
            {t("participant.form.allergies")}
            <textarea
              name="allergies"
              className={input}
              maxLength={1000}
              defaultValue={p.allergie || ""}
            />
          </label>
          <label className={field}>
            {t("participant.form.accessibilityNeeds")}
            <select
              name="needs"
              className={input}
              required
              value={needs}
              onChange={(e) => setNeeds(e.target.value)}
            >
              {options(
                ["yes", "no"],
                [
                  t("participant.form.hostCity.optionYes"),
                  t("registration.no"),
                ],
              )}
            </select>
          </label>
          {needs === "yes" && (
            <div className={grid}>
              {DIFFICOLTA_ACCESSIBILITA_OPTIONS.map((item, i) => (
                <label key={item} className="flex gap-2 text-sm">
                  <input
                    name="accessibility"
                    type="checkbox"
                    className={tick}
                    value={item}
                    defaultChecked={accessibility.includes(item)}
                  />
                  {t(
                    "participant.option.accessibility." +
                      [
                        "seeing",
                        "hearing",
                        "walking",
                        "selfCare",
                        "concentration",
                        "communicating",
                        "wheelchair",
                        "accessibleAccommodation",
                        "assistance",
                      ][i],
                  )}
                </label>
              ))}
            </div>
          )}
          <label className={field}>
            {t("registration.notes")}
            <textarea name="notes" className={input} maxLength={2000} />
          </label>
        </Section>
        <Section title={t("registration.document")}>
          <DocumentFields draft={documentDraft} />
        </Section>
        <Staff previous={p.staff_preferences} />
        <section className={card}>
          <label className="flex gap-3">
            <input className={tick} name="privacy" type="checkbox" required />
            <span>
              {t("registration.accept")}{" "}
              <a
                className="text-indigo-700 underline"
                target="_blank"
                rel="noopener noreferrer"
                href="https://www.iubenda.com/privacy-policy/59338647"
              >
                {t("registration.privacy")}
              </a>
            </span>
          </label>
          {notice}
          <button className={button + " w-full"} disabled={busy}>
            {t(busy ? "participant.form.saving" : "registration.submit")}
          </button>
        </section>
      </form>
    </div>
  );
}
