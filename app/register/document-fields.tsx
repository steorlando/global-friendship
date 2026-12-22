"use client";
import { useState } from "react";
import { HOSTEL_IDENTITY_DOCUMENT_TYPES } from "@/lib/alloggi/check-in";
import { useI18n } from "@/lib/i18n/provider";
import {
  documentFields,
  type DocumentDraft,
} from "@/lib/registration/validation";
import { DEPARTURE_DATE_MAX } from "@/lib/partecipante/constants";

export function DocumentFields({ draft }: { draft: DocumentDraft }) {
  const { t } = useI18n();
  const [expiry, setExpiry] = useState(draft.identityDocumentExpirationDate);
  const input =
    "mt-1.5 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base";
  return (
    <>
      <p className="mb-4 text-sm text-slate-600">{t("registration.docHint")}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {documentFields.map((field) => (
          <label key={field} className="min-w-0 text-sm font-medium">
            {t("participant.hostelCheckIn." + field)}
            {field === "identityDocumentType" ? (
              <select
                className={input}
                name={field}
                defaultValue={draft[field] ?? ""}
              >
                <option value="">{t("common.select")}</option>
                {HOSTEL_IDENTITY_DOCUMENT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t("participant.hostelCheckIn.documentType." + type)}
                  </option>
                ))}
              </select>
            ) : (
              <input
                name={field}
                className={input}
                type={field.endsWith("Date") ? "date" : "text"}
                autoComplete="off"
                maxLength={field === "identityDocumentNumber" ? 80 : 100}
                defaultValue={draft[field] ?? ""}
                onChange={
                  field === "identityDocumentExpirationDate"
                    ? (e) => setExpiry(e.target.value)
                    : undefined
                }
              />
            )}
          </label>
        ))}
      </div>
      {expiry && expiry < DEPARTURE_DATE_MAX && (
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {t("registration.expired")}
        </p>
      )}
    </>
  );
}
