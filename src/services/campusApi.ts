import {
  BUILDINGS,
  BuildingInfo,
  CAMPUS_EVENTS,
  CLASSROOMS_AND_FACILITIES,
  CampusEvent,
  ClassroomFacility,
  CustomMarker,
  DEFAULT_CUSTOM_MARKERS,
  MarkerCategory,
} from '../data/campusData';

const CAMPUS_CACHE_KEY = 'umu_campus_dataset_v1';
const MARKERS_CACHE_KEY = 'umu_campus_markers_v1';
const PENDING_QUEUE_KEY = 'umu_campus_marker_queue_v1';

export interface CampusDatasetResponse {
  buildings: BuildingInfo[];
  facilities: ClassroomFacility[];
  events: CampusEvent[];
  fromOfflineCache: boolean;
}

type PendingOp =
  | { kind: 'create'; tempId: string; payload: { title: string; category: MarkerCategory; description: string; worldX: number; worldZ: number } }
  | { kind: 'delete'; id: string };

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export async function fetchCampusDataset(): Promise<CampusDatasetResponse> {
  try {
    const res = await fetch('/api/campus', { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const dataset = {
      buildings: Array.isArray(data.buildings) ? data.buildings : BUILDINGS,
      facilities: Array.isArray(data.facilities) ? data.facilities : CLASSROOMS_AND_FACILITIES,
      events: Array.isArray(data.events) ? data.events : CAMPUS_EVENTS,
    };
    writeJson(CAMPUS_CACHE_KEY, dataset);
    return { ...dataset, fromOfflineCache: false };
  } catch {
    const cached = readJson(CAMPUS_CACHE_KEY, {
      buildings: BUILDINGS,
      facilities: CLASSROOMS_AND_FACILITIES,
      events: CAMPUS_EVENTS,
    });
    return { ...cached, fromOfflineCache: true };
  }
}

export async function fetchMarkers(): Promise<{ markers: CustomMarker[]; fromOfflineCache: boolean }> {
  try {
    await flushPendingMarkerQueue();
    const res = await fetch('/api/markers', { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const markers = Array.isArray(data.markers) ? (data.markers as CustomMarker[]) : DEFAULT_CUSTOM_MARKERS;
    writeJson(MARKERS_CACHE_KEY, markers);
    return { markers, fromOfflineCache: false };
  } catch {
    const cached = readJson<CustomMarker[]>(MARKERS_CACHE_KEY, DEFAULT_CUSTOM_MARKERS);
    return { markers: cached, fromOfflineCache: true };
  }
}

export async function createCustomMarker(input: {
  title: string;
  category: MarkerCategory;
  description: string;
  worldX: number;
  worldZ: number;
}): Promise<{ marker: CustomMarker; queuedOffline: boolean }> {
  try {
    const res = await fetch('/api/markers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      if (res.status >= 400 && res.status < 500) {
        throw new Error(errBody.error || 'Please check the marker details.');
      }
      throw new Error('Server unavailable');
    }
    const { marker } = (await res.json()) as { marker: CustomMarker };
    const current = readJson<CustomMarker[]>(MARKERS_CACHE_KEY, DEFAULT_CUSTOM_MARKERS);
    writeJson(MARKERS_CACHE_KEY, [marker, ...current.filter((m) => m.id !== marker.id)]);
    return { marker, queuedOffline: false };
  } catch (err) {
    // Re-throw validation errors; only queue offline when network/server fails
    if (err instanceof Error && !err.message.includes('Failed to fetch') && !err.message.includes('Server unavailable') && !err.message.includes('NetworkError')) {
      throw err;
    }
    const offlineMarker: CustomMarker = {
      id: `mk-local-${Date.now().toString(36)}`,
      ...input,
      createdAt: new Date().toISOString(),
      pendingSync: true,
    };
    const current = readJson<CustomMarker[]>(MARKERS_CACHE_KEY, DEFAULT_CUSTOM_MARKERS);
    writeJson(MARKERS_CACHE_KEY, [offlineMarker, ...current]);
    const queue = readJson<PendingOp[]>(PENDING_QUEUE_KEY, []);
    queue.push({ kind: 'create', tempId: offlineMarker.id, payload: input });
    writeJson(PENDING_QUEUE_KEY, queue);
    return { marker: offlineMarker, queuedOffline: true };
  }
}

export async function deleteCustomMarker(id: string): Promise<void> {
  const current = readJson<CustomMarker[]>(MARKERS_CACHE_KEY, DEFAULT_CUSTOM_MARKERS);
  writeJson(MARKERS_CACHE_KEY, current.filter((m) => m.id !== id));

  if (id.startsWith('mk-local-')) {
    const queue = readJson<PendingOp[]>(PENDING_QUEUE_KEY, []);
    writeJson(
      PENDING_QUEUE_KEY,
      queue.filter((op) => !(op.kind === 'create' && op.tempId === id))
    );
    return;
  }

  try {
    const res = await fetch(`/api/markers/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok && res.status !== 404) throw new Error('Delete failed');
  } catch {
    const queue = readJson<PendingOp[]>(PENDING_QUEUE_KEY, []);
    queue.push({ kind: 'delete', id });
    writeJson(PENDING_QUEUE_KEY, queue);
  }
}

export async function flushPendingMarkerQueue(): Promise<boolean> {
  const queue = readJson<PendingOp[]>(PENDING_QUEUE_KEY, []);
  if (queue.length === 0) return false;

  const remaining: PendingOp[] = [];
  for (const op of queue) {
    try {
      if (op.kind === 'create') {
        const res = await fetch('/api/markers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(op.payload),
        });
        if (!res.ok) remaining.push(op);
      } else if (op.kind === 'delete') {
        const res = await fetch(`/api/markers/${encodeURIComponent(op.id)}`, { method: 'DELETE' });
        if (!res.ok && res.status !== 404) remaining.push(op);
      }
    } catch {
      remaining.push(op);
    }
  }
  writeJson(PENDING_QUEUE_KEY, remaining);
  return remaining.length < queue.length;
}
