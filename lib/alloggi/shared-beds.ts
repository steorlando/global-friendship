export type BedScope = {
  need: number;
  rooms: { id: string; hotelId: string; capacity: number }[];
};

// This is a capacity calculation only. It never changes an actual room assignment.
// A shared room counts once across the selected groups, including aggregated Rome.
export function summarizeBeds(scopes: BedScope[], hotels: { id: string }[]) {
  const hotelBedCounts: Record<string, number> = Object.fromEntries(
    hotels.map(({ id }) => [id, 0])
  );
  const filled = new Map<string, number[]>();
  let assignedBedCount = 0;
  let unassignedBedCount = 0;
  for (const scope of scopes) {
    for (const room of scope.rooms) {
      if (filled.has(room.id)) continue;
      filled.set(room.id, []);
      hotelBedCounts[room.hotelId] += room.capacity;
      assignedBedCount += room.capacity;
    }
  }

  // Try a free bed or move a previous match to another room in its own scope.
  // This avoids counting a bed twice when multiple groups have no other rooms.
  function match(group: number, seen: Set<string>): boolean {
    for (const room of scopes[group].rooms) {
      if (seen.has(room.id)) continue;
      const beds = filled.get(room.id)!;
      if (beds.length < room.capacity) {
        beds.push(group);
        return true;
      }
    }
    for (const room of scopes[group].rooms) {
      if (seen.has(room.id)) continue;
      seen.add(room.id);
      const beds = filled.get(room.id)!;
      for (let i = 0; i < beds.length; i++) {
        if (beds[i] !== group && match(beds[i], seen)) {
          beds[i] = group;
          return true;
        }
      }
    }
    return false;
  }
  scopes.forEach(({ need }, group) => {
    for (let n = 0; n < need; n++) {
      if (!match(group, new Set())) {
        unassignedBedCount += need - n;
        break;
      }
    }
  });
  return { assignedBedCount, unassignedBedCount, hotelBedCounts };
}
