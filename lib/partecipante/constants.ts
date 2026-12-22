export const ARRIVAL_DATE_MIN = "2027-08-26";
export const ARRIVAL_DATE_MAX = "2027-08-28";
export const DEPARTURE_DATE_MIN = "2027-08-28";
export const DEPARTURE_DATE_MAX = "2027-08-30";

export const ALLOGGIO_OPTIONS = [
  "I arranged my own accommodation / Ho trovato un alloggio autonomamente",
  "I'm staying at the accommodation provided by the organization / Alloggero presso la struttura fornita dall'organizzazione",
] as const;

export const ALLOGGIO_SHORT_OPTIONS = [
  "Provided by organization",
  "Atonoumous",
] as const;

export const OPERATOR_ACCOMMODATION_PREFERENCE_OPTIONS = [
  "Hostel with group",
  "Hotel",
] as const;

export const DRIVER_REGISTRATION_TYPE = "Driver - Autista";

export const REGISTRATION_TYPE_OPTIONS = [
  "Higher student - liceale (14-18 years old)",
  "Undergraduate - universitario(18-25 years old)",
  "Worker - lavoratore (18-25 years old)",
  "Operator - Operatore",
  DRIVER_REGISTRATION_TYPE,
] as const;

const ALLOGGIO_SHORT_TO_LONG_MAP: Record<string, (typeof ALLOGGIO_OPTIONS)[number]> = {
  "Provided by organization": ALLOGGIO_OPTIONS[1],
  Atonoumous: ALLOGGIO_OPTIONS[0],
};

export function alloggioShortToLong(
  value: string | null | undefined
): (typeof ALLOGGIO_OPTIONS)[number] | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (trimmed in ALLOGGIO_SHORT_TO_LONG_MAP) {
    return ALLOGGIO_SHORT_TO_LONG_MAP[trimmed];
  }

  const lowered = trimmed.toLowerCase();
  if (
    lowered.includes("arranged my own accommodation") ||
    lowered.includes("alloggio autonomamente") ||
    lowered === "autonomous" ||
    lowered === "autonomo"
  ) {
    return ALLOGGIO_OPTIONS[0];
  }
  if (
    lowered.includes("accommodation provided by the organization") ||
    lowered.includes("struttura fornita dall'organizzazione") ||
    lowered.includes("struttura fornita dall’organizzazione")
  ) {
    return ALLOGGIO_OPTIONS[1];
  }

  if (ALLOGGIO_OPTIONS.includes(trimmed as (typeof ALLOGGIO_OPTIONS)[number])) {
    return trimmed as (typeof ALLOGGIO_OPTIONS)[number];
  }

  return null;
}

export function alloggioLongToShort(value: string | null | undefined): string | null {
  const normalizedLong = alloggioShortToLong(value);
  if (!normalizedLong) return null;
  return normalizedLong === ALLOGGIO_OPTIONS[0]
    ? ALLOGGIO_SHORT_OPTIONS[1]
    : ALLOGGIO_SHORT_OPTIONS[0];
}

export function isAutonomousAccommodation(
  value: string | null | undefined
): boolean {
  return alloggioShortToLong(value) === ALLOGGIO_OPTIONS[0];
}

export function isOperatorRegistrationType(value: string | null | undefined): boolean {
  const normalized = (value ?? "").trim().toLowerCase();
  return normalized.includes("operator") || normalized.includes("operatore");
}

export function normalizeOperatorAccommodationPreference(
  value: string | null | undefined
): (typeof OPERATOR_ACCOMMODATION_PREFERENCE_OPTIONS)[number] | null {
  const normalized = (value ?? "").trim();
  if (!normalized) return null;

  if (
    OPERATOR_ACCOMMODATION_PREFERENCE_OPTIONS.includes(
      normalized as (typeof OPERATOR_ACCOMMODATION_PREFERENCE_OPTIONS)[number]
    )
  ) {
    return normalized as (typeof OPERATOR_ACCOMMODATION_PREFERENCE_OPTIONS)[number];
  }

  const lowered = normalized.toLowerCase();
  if (
    lowered.includes("hostel") ||
    lowered.includes("ostello") ||
    lowered.includes("giovani") ||
    lowered.includes("young") ||
    lowered.includes("group") ||
    lowered.includes("gruppo")
  ) {
    return "Hostel with group";
  }

  if (lowered.includes("hotel") || lowered.includes("albergo")) {
    return "Hotel";
  }

  return null;
}

export const ESIGENZE_ALIMENTARI_OPTIONS = [
  "Vegetarian",
  "Vegan",
  "I don't eat pork",
  "Other",
] as const;

export const DIFFICOLTA_ACCESSIBILITA_OPTIONS = [
  "Difficulty seeing, even when wearing glasses",
  "Difficulty hearing, even when using a hearing aid",
  "Difficulty walking or climbing steps",
  "Difficulty with self-care (washing or dressing)",
  "Difficulty concentrating or remembering",
  "Difficulty communicating or being understood",
  "I use a wheelchair or mobility aid",
  "I need accessible accommodation",
  "I need assistance during the event",
] as const;

export function parseStoredDifficoltaAccessibilita(
  value: string | null | undefined
): string[] {
  if (!value) return [];
  const normalized = value.toLowerCase();

  return DIFFICOLTA_ACCESSIBILITA_OPTIONS.filter((option) =>
    normalized.includes(option.toLowerCase())
  );
}

export const HOST_CITY_PRESENCE_OPTIONS = [
  "Opening ceremony · Friday 27 August", "Dinner · Friday 27 August",
  "Morning · Saturday 28 August", "Lunch · Saturday 28 August",
  "Afternoon · Saturday 28 August", "Dinner · Saturday 28 August",
  "Morning · Sunday 29 August", "Lunch · Sunday 29 August",
  "Afternoon · Sunday 29 August", "Dinner and party · Sunday 29 August",
];
