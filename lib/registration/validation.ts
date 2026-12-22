import {
  ALLOGGIO_OPTIONS,
  alloggioLongToShort,
  ARRIVAL_DATE_MIN,
  ARRIVAL_DATE_MAX,
  DEPARTURE_DATE_MIN,
  DEPARTURE_DATE_MAX,
  HOST_CITY_PRESENCE_OPTIONS,
  DIFFICOLTA_ACCESSIBILITA_OPTIONS,
  ESIGENZE_ALIMENTARI_OPTIONS,
  OPERATOR_ACCOMMODATION_PREFERENCE_OPTIONS,
  REGISTRATION_TYPE_OPTIONS,
  isOperatorRegistrationType,
} from "../partecipante/constants.ts";
import {
  HOSTEL_IDENTITY_DOCUMENT_TYPES,
  type HostelCheckInInput,
} from "../alloggi/check-in.ts";
import { calcEtaAtEvent } from "../tally/calculated-fields.ts";
import { normalizeParticipantStaffAvailabilityInput } from "../partecipante/staff-availability.ts";
import nationalities from "./nationalities.json" with { type: "json" };

export type Catalog = {
  countries: string[];
  cities: { country: string; city: string }[];
  rome: { group_id: string; label: string; enabled: boolean }[];
};
export type DocumentDraft = Partial<Record<keyof HostelCheckInInput, string>>;
export const documentFields = [
  "identityDocumentType",
  "identityDocumentNumber",
  "identityDocumentCountry",
  "identityDocumentIssuingCity",
  "identityDocumentIssueDate",
  "identityDocumentExpirationDate",
] as const;

export function readText(
  data: FormData,
  key: string,
  max = 120,
  required = false,
) {
  const value = data.get(key);
  const text = typeof value === "string" ? value.trim() : "";
  if ((required && !text) || text.length > max)
    throw new Error("registration.invalid");
  return text;
}

function date(value: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    throw new Error("registration.dateError");
  return value;
}

export function readDocument(data: FormData): DocumentDraft {
  const draft: DocumentDraft = {};
  for (const key of documentFields) {
    const value = readText(
      data,
      key,
      key === "identityDocumentNumber" ? 80 : 100,
    );
    if (!value) continue;
    if (
      key === "identityDocumentType" &&
      !HOSTEL_IDENTITY_DOCUMENT_TYPES.some((type) => type === value)
    )
      throw new Error("registration.invalid");
    draft[key] = key.endsWith("Date") ? date(value) : value;
  }
  if (
    draft.identityDocumentIssueDate &&
    draft.identityDocumentExpirationDate &&
    draft.identityDocumentIssueDate >= draft.identityDocumentExpirationDate
  )
    throw new Error("registration.dateError");
  return draft;
}

export function readRegistration(data: FormData, catalog: Catalog) {
  const required = (key: string) => readText(data, key, 120, true);
  function choice(key: string, options: readonly string[]) {
    const value = readText(data, key, 250, true);
    if (!options.includes(value)) throw new Error("registration.invalid");
    return value;
  }
  function multiple(key: string, options: readonly string[]) {
    const values = [...new Set(data.getAll(key).map(String))];
    if (values.some((value) => !options.includes(value)))
      throw new Error("registration.invalid");
    return values;
  }
  const residence = choice("country", catalog.countries);
  const cities = catalog.cities
    .filter((c) => c.country === residence)
    .map((c) => c.city);
  const other = data.get("city") === "__other";
  const city = other
    ? readText(data, "otherCity", 90, true)
    : choice("city", cities);
  if (
    other &&
    (cities.some((c) => c.toLowerCase() === city.toLowerCase()) ||
      ["roma", "rome", "madrid"].includes(city.toLowerCase()))
  )
    throw new Error("registration.invalid");
  const rome = residence === "Italy" && city === "Roma";
  const host = residence === "Spain" && city === "Madrid";
  const type = choice("type", REGISTRATION_TYPE_OPTIONS);
  const birth = date(required("birth"));
  const age = calcEtaAtEvent(birth);
  if (
    birth > new Date().toISOString().slice(0, 10) ||
    age === null ||
    age < 0 ||
    age > 120
  )
    throw new Error("registration.dateError");
  const arrival = host ? null : date(required("arrival"));
  const departure = host ? null : date(required("departure"));
  if (
    arrival &&
    departure &&
    (arrival < ARRIVAL_DATE_MIN ||
      arrival > ARRIVAL_DATE_MAX ||
      departure < DEPARTURE_DATE_MIN ||
      departure > DEPARTURE_DATE_MAX ||
      departure < arrival)
  )
    throw new Error("registration.dateError");
  const entire = host ? choice("entire", ["yes", "no"]) === "yes" : null;
  const moments =
    entire === false ? multiple("moments", HOST_CITY_PRESENCE_OPTIONS) : [];
  if (entire === false && !moments.length)
    throw new Error("registration.moments");
  const stay = host ? null : choice("stay", ALLOGGIO_OPTIONS);
  const needs = choice("needs", ["yes", "no"]) === "yes";
  const food = multiple("food", ESIGENZE_ALIMENTARI_OPTIONS);
  const extraFood = food.includes("Other")
    ? readText(data, "foodDetails", 400)
    : "";
  const accessibility = needs
    ? multiple("accessibility", DIFFICOLTA_ACCESSIBILITA_OPTIONS)
    : [];
  if (needs && !accessibility.length)
    throw new Error("registration.accessibility");
  if (data.get("privacy") !== "on") throw new Error("registration.invalid");
  const confirmed = data.get("staff") === "on";
  const staff = confirmed
    ? normalizeParticipantStaffAvailabilityInput({
        areas: data.getAll("areas"),
        bandRole: data.get("bandRole"),
        bandInstrument: data.get("instrument"),
        socialMediaTasks: data.getAll("social"),
        socialMediaOther: data.get("socialOther"),
      })
    : null;
  if (staff && !staff.ok) throw new Error("registration.staffError");
  return {
    form: {
      nome: required("name"),
      cognome: required("surname"),
      telefono: required("phone"),
      data_nascita: birth,
      luogo_nascita: readText(data, "birthPlace") || null,
      eta: age,
      nazione: choice("nationality", nationalities),
      sesso: choice("sex", ["Male", "Female"]),
      paese_residenza: residence,
      città: city,
      other_city: other,
      rome_group_id: rome
        ? choice(
            "rome",
            catalog.rome.filter((r) => r.enabled).map((r) => r.group_id),
          )
        : null,
      gruppo_leader: required("leader"),
      tipo_iscrizione: type,
      data_arrivo: arrival,
      data_partenza: departure,
      alloggio: stay,
      alloggio_short: alloggioLongToShort(stay),
      preferenza_alloggio_operatore:
        isOperatorRegistrationType(type) && stay === ALLOGGIO_OPTIONS[1]
          ? choice("operator", OPERATOR_ACCOMMODATION_PREFERENCE_OPTIONS)
          : null,
      partecipa_intero_evento: entire,
      presenza_dettaglio: moments.length
        ? Object.fromEntries(moments.map((m) => [m, true]))
        : null,
      esigenze_alimentari: food.length
        ? [...food, extraFood].filter(Boolean).join(", ")
        : null,
      allergie: readText(data, "allergies", 1000) || null,
      disabilita_accessibilita: needs,
      difficolta_accessibilita: accessibility.join(", ") || null,
      note: readText(data, "notes", 2000) || null,
      privacy_accettata: true,
      staff_confirmed: confirmed,
      document: readDocument(data),
    },
    staff: staff?.value ?? null,
  };
}
