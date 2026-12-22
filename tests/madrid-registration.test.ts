import { strict as assert } from "node:assert";
import test from "node:test";
import { finishGoogleSignIn } from "../lib/auth/google-callback.ts";
import { entryDestination } from "../lib/auth/post-login.ts";
import {
  readDocument,
  readRegistration,
} from "../lib/registration/validation.ts";
import { personalSections, canOpenSection } from "../lib/auth/roles.ts";
import {
  ALLOGGIO_OPTIONS,
  REGISTRATION_TYPE_OPTIONS,
  HOST_CITY_PRESENCE_OPTIONS,
} from "../lib/partecipante/constants.ts";

const catalog = {
  countries: ["Italy", "Spain", "France"],
  cities: [
    { country: "Italy", city: "Roma" },
    { country: "Italy", city: "Milano" },
    { country: "Spain", city: "Madrid" },
    { country: "France", city: "Paris" },
  ],
  rome: [
    { group_id: "alpha", label: "Alpha", enabled: true },
    { group_id: "retired", label: "Retired", enabled: false },
  ],
};

test("the homepage keeps event registration distinct from existing account access", () => {
  assert.equal(entryDestination("register"), "/register");
  assert.equal(entryDestination("access"), "/access");
  assert.equal(entryDestination("tours"), "/dashboard/partecipante/tours");
  for (const other of [undefined, "/dashboard/admin", "https://example.org"]) {
    assert.equal(entryDestination(other), "/access");
  }
});

test("Google returns to the portal and only the Supabase code reaches PKCE", async () => {
  const origin = "https://portal.globalfriendship.eu";
  const response = await finishGoogleSignIn(
    new Request(origin + "/auth/google/callback?code=a%2Bb&state=s&extra=ignore"),
    "https://auth.example.org",
    async (url, options) => {
      assert.equal(String(url), "https://auth.example.org/auth/v1/callback?state=s&code=a%2Bb");
      assert.equal(options?.redirect, "manual");
      assert.equal(options?.cache, "no-store");
      return Response.redirect(origin + "/auth/callback?code=pkce&extra=ignore#other");
    },
  );
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), origin + "/auth/callback?code=pkce");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
});

test("cancelled or invalid Google sign-ins return to login without sending a code elsewhere", async () => {
  const origin = "https://portal.globalfriendship.eu";
  const request = (query: string) => new Request(origin + "/auth/google/callback?" + query);
  const backend = "https://auth.example.org";
  const failed = origin + "/login?error=oauth";
  for (const bad of ["error=access_denied&state=s", "code=a", "code=a&code=b&state=s"]) {
    let sent = false;
    const response = await finishGoogleSignIn(request(bad), backend, async () => {
      sent = true;
      return new Response();
    });
    assert.equal(sent, false);
    assert.equal(response.headers.get("location"), failed);
  }
  for (const location of ["https://elsewhere.example/auth/callback?code=c", origin + "/auth/callback?error=failed", origin + "/login?code=bad"]) {
    const response = await finishGoogleSignIn(request("state=s&code=ok"), backend, async () => Response.redirect(location));
    assert.equal(response.headers.get("location"), failed);
  }
});

function input(values: Record<string, string> = {}) {
  const data = new FormData();
  for (const [k, v] of Object.entries({
    name: "Person",
    surname: "One",
    phone: "+34000000000",
    birth: "2009-08-28",
    sex: "Female",
    nationality: "Spanish",
    country: "Italy",
    city: "Milano",
    leader: "Leader",
    type: REGISTRATION_TYPE_OPTIONS[1],
    arrival: "2027-08-26",
    departure: "2027-08-30",
    stay: ALLOGGIO_OPTIONS[1],
    needs: "no",
    privacy: "on",
    ...values,
  }))
    data.set(k, v);
  return data;
}

test("Madrid age, optional fields, and protected server fields", () => {
  const { form, staff } = readRegistration(
    input({
      gruppo_id: "admin",
      email: "spoof",
      fee_paid: "235",
      areas: "choir",
    }),
    catalog,
  );
  assert.equal(form.eta, 17);
  assert.equal(staff, null);
  assert.equal(form.staff_confirmed, false);
  assert.deepEqual(form.document, {});
  assert.equal(
    "email" in form || "fee_paid" in form || "gruppo_id" in form,
    false,
  );
});

test("country, city and active Rome group are checked together", () => {
  assert.throws(() => readRegistration(input({ city: "Paris" }), catalog));
  assert.throws(() => readRegistration(input({ city: "Roma" }), catalog));
  assert.throws(() =>
    readRegistration(input({ city: "Roma", rome: "retired" }), catalog),
  );
  assert.throws(() =>
    readRegistration(input({ city: "__other", otherCity: "roma" }), catalog),
  );
  assert.equal(
    readRegistration(input({ city: "Roma", rome: "alpha" }), catalog).form
      .rome_group_id,
    "alpha",
  );
  assert.equal(
    readRegistration(input({ rome: "alpha" }), catalog).form.rome_group_id,
    null,
  );
  assert.equal(
    readRegistration(input({ country: "France", city: "Paris" }), catalog).form
      .paese_residenza,
    "France",
  );
});

test("host attendance replaces travel and requires moments for partial attendance", () => {
  const local = { country: "Spain", city: "Madrid", entire: "no" };
  assert.throws(() => readRegistration(input(local), catalog));
  const { form } = readRegistration(
    input({ ...local, moments: HOST_CITY_PRESENCE_OPTIONS[0] }),
    catalog,
  );
  assert.equal(form.alloggio, null);
  assert.equal(form.data_arrivo, null);
  assert.equal(form.data_partenza, null);
  assert.equal(form.partecipa_intero_evento, false);
});

test("no old dates, impossible birthdays, missing consent, or hotel preference on autonomous stay", () => {
  for (const [k, v] of Object.entries({
    arrival: "2026-08-27",
    departure: "2027-08-31",
    birth: "2010-02-30",
    privacy: "",
  }))
    assert.throws(() => readRegistration(input({ [k]: v }), catalog));
  const operator = { type: REGISTRATION_TYPE_OPTIONS[3] };
  assert.throws(() => readRegistration(input(operator), catalog));
  assert.equal(
    readRegistration(
      input({ ...operator, operator: "Hotel", stay: ALLOGGIO_OPTIONS[0] }),
      catalog,
    ).form.preferenza_alloggio_operatore,
    null,
  );
});

test("document drafts can be incomplete or expired, never malformed", () => {
  assert.deepEqual(
    readDocument(input({ identityDocumentExpirationDate: "2020-04-04" })),
    { identityDocumentExpirationDate: "2020-04-04" },
  );
  assert.throws(() =>
    readDocument(input({ identityDocumentIssueDate: "2020-13-40" })),
  );
  assert.throws(() => readDocument(input({ identityDocumentType: "unknown" })));
});

test("service choices require explicit confirmation and conditional details", () => {
  const args = { staff: "on", areas: "band", bandRole: "instrument" };
  assert.throws(() => readRegistration(input(args), catalog));
  assert.equal(
    readRegistration(input({ ...args, instrument: "Guitar" }), catalog).staff
      ?.bandInstrument,
    "Guitar",
  );
  assert.throws(() =>
    readRegistration(
      input({ staff: "on", areas: "social_media", social: "other" }),
      catalog,
    ),
  );
  assert.deepEqual(
    readRegistration(input({ staff: "on", areas: "choir" }), catalog).staff
      ?.areas,
    ["choir"],
  );
});

test("one account can have several independent sections, active registration determines participant access", () => {
  const roles = personalSections(
    ["manager", "capogruppo", "manager", "bogus"],
    true,
  );
  assert.deepEqual(roles, ["partecipante", "capogruppo", "manager"]);
  assert.equal(canOpenSection("admin", roles), false);
  assert.equal(canOpenSection("alloggi", roles), true);
  assert.equal(canOpenSection("capogruppo", ["manager"]), false);
  assert.deepEqual(personalSections(["partecipante", "accoglienza"], false), [
    "accoglienza",
  ]);
  assert.deepEqual(personalSections(["tour_manager"], true), [
    "partecipante",
    "tour_manager",
  ]);
});
