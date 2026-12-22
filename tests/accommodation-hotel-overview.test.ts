import { strict as assert } from "node:assert";
import test from "node:test";
import { buildAccommodationHotelOverview } from "../lib/alloggi/hotel-overview.ts";
import { summarizeBeds } from "../lib/alloggi/shared-beds.ts";

test("buildAccommodationHotelOverview counts unassigned and hotel allocations by group", () => {
  const overview = buildAccommodationHotelOverview({
    groups: [
      { id: "g1", name: "Roma Centro" },
      { id: "g2", name: "Milano" },
    ],
    hotels: [
      {
        id: "h1",
        name: "Wombat's",
        address: null,
        googleMapsUrl: null,
        createdAt: "",
        roomCount: 4,
      },
      {
        id: "h2",
        name: "Equity Point",
        address: null,
        googleMapsUrl: null,
        createdAt: "",
        roomCount: 3,
      },
    ],
    participants: [
      {
        id: "p1",
        personal_code: "12",
        nome: "Anna",
        cognome: "Rossi",
        email: "anna@example.com",
        gruppo_id: "g1",
        gruppo_label: null,
        alloggio: null,
        alloggio_short: "Provided by organization",
        citta: "Roma",
      },
      {
        id: "p2",
        gruppo_id: "g1",
        gruppo_label: null,
        alloggio: null,
        alloggio_short: "Provided by organization",
        citta: "Rome",
      },
      {
        id: "p3",
        gruppo_id: "g1",
        gruppo_label: null,
        alloggio: null,
        alloggio_short: "Autonomous",
        citta: "Roma",
      },
      {
        id: "p4",
        gruppo_id: "g2",
        gruppo_label: null,
        alloggio: null,
        alloggio_short: "Provided by organization",
        citta: "Milano",
      },
      {
        id: "p5",
        tipo_iscrizione: "Operator - Operatore",
        preferenza_alloggio_operatore: "Hotel",
        gruppo_id: "g2",
        gruppo_label: null,
        alloggio: null,
        alloggio_short: "Provided by organization",
        citta: "Milano",
      },
    ],
    assignments: [
      { partecipante_id: "p1", stanza_id: "r1" },
      { partecipante_id: "p4", stanza_id: "r2" },
    ],
    roomAllocations: [
      { gruppo_id: "g1", stanza_id: "r1" },
      { gruppo_id: "g1", stanza_id: "r3" },
      { gruppo_id: "g2", stanza_id: "r2" },
    ],
    rooms: [
      { id: "r1", albergo_id: "h1", capienza: 4, numero_reale: "101" },
      { id: "r2", albergo_id: "h2", capienza: 2 },
      { id: "r3", albergo_id: "h1", capienza: 3 },
    ],
  });

  assert.equal(overview.hotels.length, 2);
  assert.equal(overview.rows.length, 2);
  assert.deepEqual(overview.hotelAvailability, {
    h1: { emptyRoomCount: 1, emptyBedCount: 6 },
    h2: { emptyRoomCount: 0, emptyBedCount: 1 },
  });

  const romaRow = overview.rows.find((row) => row.groupId === "g1");
  const milanoRow = overview.rows.find((row) => row.groupId === "g2");

  assert.ok(romaRow);
  assert.ok(milanoRow);

  assert.equal(romaRow.needsAccommodationCount, 2);
  assert.equal(romaRow.unassignedCount, 1);
  assert.equal(romaRow.hotelCounts.h1, 1);
  assert.equal(romaRow.hotelCounts.h2, 0);
  assert.equal(romaRow.assignedBedCount, 7);
  assert.equal(romaRow.unassignedBedCount, 0);
  assert.equal(romaRow.hotelBedCounts.h1, 7);
  assert.equal(romaRow.hotelBedCounts.h2, 0);
  assert.equal(romaRow.isRomeGroup, true);

  assert.equal(milanoRow.needsAccommodationCount, 2);
  assert.equal(milanoRow.unassignedCount, 0);
  assert.equal(milanoRow.hotelCounts.h1, 0);
  assert.equal(milanoRow.hotelCounts.h2, 1);
  assert.equal(milanoRow.assignedBedCount, 2);
  assert.equal(milanoRow.unassignedBedCount, 0);
  assert.equal(milanoRow.hotelBedCounts.h1, 0);
  assert.equal(milanoRow.hotelBedCounts.h2, 2);
  assert.equal(milanoRow.isRomeGroup, false);

  assert.equal(overview.totals.needsAccommodationCount, 4);
  assert.equal(overview.totals.unassignedCount, 1);
  assert.equal(overview.totals.hotelCounts.h1, 1);
  assert.equal(overview.totals.hotelCounts.h2, 1);
  assert.equal(overview.totals.assignedBedCount, 9);
  assert.equal(overview.totals.unassignedBedCount, 0);
  assert.equal(overview.totals.hotelBedCounts.h1, 7);
  assert.equal(overview.totals.hotelBedCounts.h2, 2);

  assert.equal(overview.participants.length, 4);
  assert.deepEqual(
    overview.participants.find((participant) => participant.id === "p1"),
    {
      id: "p1",
      personalCode: "0012",
      firstName: "Anna",
      lastName: "Rossi",
      email: "anna@example.com",
      groupId: "g1",
      groupName: "Roma Centro",
      assignedHotelId: "h1",
      assignedHotelName: "Wombat's",
      roomNumber: "101",
      assignmentType: "room",
    }
  );
  assert.equal(
    overview.participants.find((participant) => participant.id === "p2")
      ?.assignmentType,
    "unassigned"
  );
  assert.equal(
    overview.participants.find((participant) => participant.id === "p5")
      ?.assignmentType,
    "operator_hotel"
  );
});

test("buildAccommodationHotelOverview excludes hotel operators from uncovered hostel beds", () => {
  const overview = buildAccommodationHotelOverview({
    groups: [{ id: "g1", name: "Germany" }],
    hotels: [
      {
        id: "h1",
        name: "Museum Street Dorm",
        address: null,
        googleMapsUrl: null,
        createdAt: "",
        roomCount: 1,
      },
    ],
    participants: [
      {
        id: "p1",
        gruppo_id: "g1",
        gruppo_label: null,
        alloggio: null,
        alloggio_short: "Provided by organization",
        citta: "Berlin",
      },
      {
        id: "p2",
        tipo_iscrizione: "Operator - Operatore",
        preferenza_alloggio_operatore: "Hotel",
        gruppo_id: "g1",
        gruppo_label: null,
        alloggio: null,
        alloggio_short: "Provided by organization",
        citta: "Berlin",
      },
    ],
    assignments: [{ partecipante_id: "p1", stanza_id: "r1" }],
    roomAllocations: [{ gruppo_id: "g1", stanza_id: "r1" }],
    rooms: [{ id: "r1", albergo_id: "h1", capienza: 1 }],
  });

  assert.equal(overview.rows[0]?.needsAccommodationCount, 2);
  assert.equal(overview.rows[0]?.unassignedCount, 0);
  assert.equal(overview.rows[0]?.assignedBedCount, 1);
  assert.equal(overview.rows[0]?.unassignedBedCount, 0);
  assert.equal(overview.totals.unassignedBedCount, 0);
});

test("a shared room is counted once in totals, including when both groups need all its beds", () => {
  const overview = buildAccommodationHotelOverview({
    groups: [
      { id: "g1", name: "Acilia" },
      { id: "g2", name: "Garbatella" },
    ],
    hotels: [
      {
        id: "h",
        name: "Test",
        address: null,
        googleMapsUrl: null,
        createdAt: "",
        roomCount: 1,
      },
    ],
    rooms: [{ id: "room", albergo_id: "h", capienza: 3 }],
    participants: [0, 1, 2, 3].map((n) => ({
      id: String(n),
      gruppo_id: n < 2 ? "g1" : "g2",
      gruppo_label: null,
      citta: "Roma",
      alloggio_short: "Provided by organization",
      alloggio: null,
    })),
    roomAllocations: ["g1", "g2"].map((gruppo_id) => ({
      gruppo_id,
      stanza_id: "room",
    })),
    assignments: [],
  });
  assert.equal(overview.rows[0].assignedBedCount, 3);
  assert.equal(overview.rows[1].assignedBedCount, 3);
  assert.equal(overview.totals.assignedBedCount, 3);
  assert.equal(overview.totals.hotelBedCounts.h, 3);
  assert.equal(overview.totals.unassignedBedCount, 1);
});

test("shared beds can cover a restricted group even when counted after a flexible group", () => {
  const shared = { id: "shared", hotelId: "h1", capacity: 2 };
  const dedicated = { id: "dedicated", hotelId: "h2", capacity: 2 };
  const hotels = [{ id: "h1" }, { id: "h2" }];
  const flexible = { need: 2, rooms: [shared, dedicated] };
  const restricted = { need: 2, rooms: [shared] };
  const summary = summarizeBeds([flexible, restricted], hotels);
  assert.deepEqual(summary, {
    assignedBedCount: 4,
    unassignedBedCount: 0,
    hotelBedCounts: { h1: 2, h2: 2 },
  });
  assert.deepEqual(summarizeBeds([restricted, flexible], hotels), summary);

  // The spare dedicated bed cannot cover a third person in the restricted group.
  const limited = summarizeBeds(
    [{ ...flexible, need: 1 }, { ...restricted, need: 3 }],
    hotels
  );
  assert.equal(limited.unassignedBedCount, 1);
});
