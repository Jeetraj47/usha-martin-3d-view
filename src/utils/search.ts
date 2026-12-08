import {
  BUILDINGS,
  BuildingInfo,
  CLASSROOMS_AND_FACILITIES,
  ClassroomFacility,
  CustomMarker,
  getBuildingById,
} from '../data/campusData';

export interface SearchResultItem {
  kind: 'building' | 'classroom' | 'marker';
  id: string;
  title: string;
  subtitle: string;
  code?: string;
  buildingId?: string;
  floor?: string;
  categoryLabel: string;
  score: number;
}

export function searchCampusDirectory(
  rawQuery: string,
  customMarkers: CustomMarker[] = [],
  buildings: BuildingInfo[] = BUILDINGS,
  facilities: ClassroomFacility[] = CLASSROOMS_AND_FACILITIES
): SearchResultItem[] {
  const q = rawQuery.trim().toLowerCase();
  const tokens = q.split(/\s+/).filter(Boolean);

  if (tokens.length === 0) {
    return buildings.map((b) => ({
      kind: 'building',
      id: b.id,
      title: b.name,
      subtitle: b.use,
      buildingId: b.id,
      categoryLabel: b.category,
      score: 10,
    }));
  }

  const results: SearchResultItem[] = [];

  for (const b of buildings) {
    const hay = `${b.name} ${b.use} ${b.tags} ${b.category}`.toLowerCase();
    if (!tokens.every((t) => hay.includes(t))) continue;
    let score = 50;
    if (b.name.toLowerCase().startsWith(q)) score += 60;
    else if (b.name.toLowerCase().includes(q)) score += 35;
    results.push({
      kind: 'building',
      id: b.id,
      title: b.name,
      subtitle: b.use,
      buildingId: b.id,
      categoryLabel: 'Building',
      score,
    });
  }

  for (const room of facilities) {
    const parent = getBuildingById(room.buildingId);
    const parentName = parent ? parent.name : room.buildingId;
    const hay = `${room.code} ${room.name} ${room.floor} ${room.type} ${parentName} ${room.keywords.join(' ')}`.toLowerCase();
    if (!tokens.every((t) => hay.includes(t))) continue;

    let score = 55;
    if (room.code.toLowerCase() === q) score += 100;
    else if (room.code.toLowerCase().startsWith(q)) score += 80;
    if (room.name.toLowerCase().includes(q)) score += 45;

    results.push({
      kind: 'classroom',
      id: room.id,
      code: room.code,
      title: room.name,
      subtitle: `${parentName} · ${room.floor}`,
      buildingId: room.buildingId,
      floor: room.floor,
      categoryLabel: room.type === 'lab' ? 'Laboratory' : room.type === 'classroom' ? 'Classroom' : 'Facility',
      score,
    });
  }

  for (const marker of customMarkers) {
    const hay = `${marker.title} ${marker.description} ${marker.category}`.toLowerCase();
    if (!tokens.every((t) => hay.includes(t))) continue;
    let score = 60;
    if (marker.title.toLowerCase().includes(q)) score += 40;
    results.push({
      kind: 'marker',
      id: marker.id,
      title: marker.title,
      subtitle: marker.description || 'Custom campus marker',
      categoryLabel: 'Saved Pin',
      score,
    });
  }

  return results.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
}

export function validateMarkerInput(input: {
  title?: unknown;
  category?: unknown;
  description?: unknown;
  worldX?: unknown;
  worldZ?: unknown;
}): { ok: true; data: { title: string; category: CustomMarker['category']; description: string; worldX: number; worldZ: number } } | { ok: false; error: string } {
  const allowedCategories = new Set(['meeting', 'study', 'event', 'shuttle', 'note']);
  const title = typeof input.title === 'string' ? input.title.replace(/[<>]/g, '').trim() : '';
  const description = typeof input.description === 'string' ? input.description.replace(/[<>]/g, '').trim() : '';
  const category = typeof input.category === 'string' && allowedCategories.has(input.category)
    ? (input.category as CustomMarker['category'])
    : 'meeting';
  const worldX = typeof input.worldX === 'number' ? input.worldX : Number(input.worldX);
  const worldZ = typeof input.worldZ === 'number' ? input.worldZ : Number(input.worldZ);

  if (title.length < 2 || title.length > 60) {
    return { ok: false, error: 'Marker name must be between 2 and 60 characters.' };
  }
  if (description.length > 200) {
    return { ok: false, error: 'Description must be 200 characters or fewer.' };
  }
  if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) {
    return { ok: false, error: 'Choose a valid location on the campus map.' };
  }
  if (Math.abs(worldX) > 700 || Math.abs(worldZ) > 500) {
    return { ok: false, error: 'Marker coordinates are outside the campus boundary.' };
  }

  return { ok: true, data: { title, category, description, worldX, worldZ } };
}
