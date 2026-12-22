// The published Budapest form must never write to the new edition.
export function POST() {
  return Response.json(
    { error: "Registration moved to https://portal.globalfriendship.eu" },
    { status: 410 },
  );
}
