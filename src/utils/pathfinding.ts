import {
  BUILDINGS,
  CustomMarker,
  NAV_EDGES,
  NAV_NODES,
  WX,
  WZ,
  getBuildingById,
} from '../data/campusData';

export interface RoutePoint {
  x: number;
  z: number;
  label?: string;
}

export interface RouteStep {
  instruction: string;
  roadName: string;
  distanceMeters: number;
}

export interface NavigationRoute {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  points: RoutePoint[];
  steps: RouteStep[];
  totalDistanceMeters: number;
  estimatedMinutes: number;
}

export interface RouteEndpoint {
  id: string;
  name: string;
  worldX: number;
  worldZ: number;
  buildingId?: string;
}

const WALKING_SPEED_MPS = 1.35; // Comfortable campus walking pace (~4.8 km/h)

const nodeMap = new Map(NAV_NODES.map((n) => [n.id, n]));

interface GraphEdge {
  to: string;
  weight: number;
  roadName: string;
}

const adjacency = new Map<string, GraphEdge[]>();
for (const node of NAV_NODES) {
  adjacency.set(node.id, []);
}
for (const [a, b, roadName] of NAV_EDGES) {
  const na = nodeMap.get(a);
  const nb = nodeMap.get(b);
  if (!na || !nb) continue;
  const dist = Math.hypot(WX(na.px) - WX(nb.px), WZ(na.py) - WZ(nb.py));
  adjacency.get(a)!.push({ to: b, weight: dist, roadName });
  adjacency.get(b)!.push({ to: a, weight: dist, roadName });
}

export function resolveEndpoint(
  endpointId: string,
  customMarkers: CustomMarker[] = []
): RouteEndpoint | null {
  const building = getBuildingById(endpointId);
  if (building) {
    return {
      id: building.id,
      name: building.name,
      worldX: WX(building.px),
      worldZ: WZ(building.py),
      buildingId: building.id,
    };
  }
  const marker = customMarkers.find((m) => m.id === endpointId);
  if (marker) {
    return {
      id: marker.id,
      name: marker.title,
      worldX: marker.worldX,
      worldZ: marker.worldZ,
    };
  }
  return null;
}

function findNearestNavNodeId(worldX: number, worldZ: number, buildingId?: string): string {
  if (buildingId) {
    const direct = NAV_NODES.find((n) => n.buildingId === buildingId);
    if (direct) return direct.id;
  }
  let bestId = NAV_NODES[0].id;
  let bestDist = Infinity;
  for (const node of NAV_NODES) {
    const d = Math.hypot(WX(node.px) - worldX, WZ(node.py) - worldZ);
    if (d < bestDist) {
      bestDist = d;
      bestId = node.id;
    }
  }
  return bestId;
}

function compassDirection(dx: number, dz: number): string {
  const angle = (Math.atan2(dz, dx) * 180) / Math.PI;
  if (angle >= -22.5 && angle < 22.5) return 'east';
  if (angle >= 22.5 && angle < 67.5) return 'southeast';
  if (angle >= 67.5 && angle < 112.5) return 'south';
  if (angle >= 112.5 && angle < 157.5) return 'southwest';
  if (angle >= 157.5 || angle < -157.5) return 'west';
  if (angle >= -157.5 && angle < -112.5) return 'northwest';
  if (angle >= -112.5 && angle < -67.5) return 'north';
  return 'northeast';
}

export function computeCampusRoute(
  fromId: string,
  toId: string,
  customMarkers: CustomMarker[] = []
): NavigationRoute | null {
  if (!fromId || !toId || fromId === toId) return null;

  const start = resolveEndpoint(fromId, customMarkers);
  const end = resolveEndpoint(toId, customMarkers);
  if (!start || !end) return null;

  const startNodeId = findNearestNavNodeId(start.worldX, start.worldZ, start.buildingId);
  const endNodeId = findNearestNavNodeId(end.worldX, end.worldZ, end.buildingId);

  // Dijkstra's algorithm on the campus road graph
  const dist = new Map<string, number>();
  const prev = new Map<string, { nodeId: string; roadName: string } | null>();
  const unvisited = new Set<string>(NAV_NODES.map((n) => n.id));

  for (const n of NAV_NODES) {
    dist.set(n.id, Infinity);
    prev.set(n.id, null);
  }
  dist.set(startNodeId, 0);

  while (unvisited.size > 0) {
    let current: string | null = null;
    let smallest = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id)!;
      if (d < smallest) {
        smallest = d;
        current = id;
      }
    }
    if (!current || smallest === Infinity) break;
    unvisited.delete(current);
    if (current === endNodeId) break;

    for (const edge of adjacency.get(current) ?? []) {
      if (!unvisited.has(edge.to)) continue;
      const alt = smallest + edge.weight;
      if (alt < dist.get(edge.to)!) {
        dist.set(edge.to, alt);
        prev.set(edge.to, { nodeId: current, roadName: edge.roadName });
      }
    }
  }

  // Reconstruct node path
  const nodePath: Array<{ nodeId: string; roadFromPrev?: string }> = [];
  let cursor: string | null = endNodeId;
  while (cursor) {
    const p = prev.get(cursor);
    nodePath.unshift({ nodeId: cursor, roadFromPrev: p?.roadName });
    cursor = p ? p.nodeId : null;
  }
  if (nodePath.length === 0 || nodePath[0].nodeId !== startNodeId) {
    return null;
  }

  const points: RoutePoint[] = [];
  const rawSegments: Array<{ roadName: string; from: RoutePoint; to: RoutePoint; dist: number }> = [];

  // Optional approach from custom marker to start nav node
  const firstNode = nodeMap.get(startNodeId)!;
  const firstPt: RoutePoint = { x: WX(firstNode.px), z: WZ(firstNode.py), label: firstNode.label };
  const startApproach = Math.hypot(start.worldX - firstPt.x, start.worldZ - firstPt.z);
  if (!start.buildingId && startApproach > 3) {
    const p0: RoutePoint = { x: start.worldX, z: start.worldZ, label: start.name };
    points.push(p0);
    rawSegments.push({ roadName: 'Campus Walkway', from: p0, to: firstPt, dist: startApproach });
  }
  points.push(firstPt);

  for (let i = 1; i < nodePath.length; i++) {
    const prevNode = nodeMap.get(nodePath[i - 1].nodeId)!;
    const currNode = nodeMap.get(nodePath[i].nodeId)!;
    const a: RoutePoint = { x: WX(prevNode.px), z: WZ(prevNode.py), label: prevNode.label };
    const b: RoutePoint = { x: WX(currNode.px), z: WZ(currNode.py), label: currNode.label };
    points.push(b);
    rawSegments.push({
      roadName: nodePath[i].roadFromPrev || 'Campus Path',
      from: a,
      to: b,
      dist: Math.hypot(b.x - a.x, b.z - a.z),
    });
  }

  // Optional final leg to custom marker
  const lastNode = nodeMap.get(endNodeId)!;
  const lastPt: RoutePoint = { x: WX(lastNode.px), z: WZ(lastNode.py), label: lastNode.label };
  const endApproach = Math.hypot(end.worldX - lastPt.x, end.worldZ - lastPt.z);
  if (!end.buildingId && endApproach > 3) {
    const pEnd: RoutePoint = { x: end.worldX, z: end.worldZ, label: end.name };
    points.push(pEnd);
    rawSegments.push({ roadName: 'Final Approach', from: lastPt, to: pEnd, dist: endApproach });
  }

  // Merge consecutive segments with the same road name into crisp human-readable steps
  const steps: RouteStep[] = [];
  for (const seg of rawSegments) {
    const dir = compassDirection(seg.to.x - seg.from.x, seg.to.z - seg.from.z);
    const prevStep = steps[steps.length - 1];
    if (prevStep && prevStep.roadName === seg.roadName) {
      prevStep.distanceMeters += seg.dist;
    } else {
      const verb = steps.length === 0 ? 'Head' : 'Continue';
      steps.push({
        instruction: `${verb} ${dir} on ${seg.roadName}`,
        roadName: seg.roadName,
        distanceMeters: seg.dist,
      });
    }
  }

  steps.push({
    instruction: `Arrive at ${end.name}`,
    roadName: end.name,
    distanceMeters: 0,
  });

  const roundedSteps = steps.map((s) => ({
    ...s,
    distanceMeters: Math.round(s.distanceMeters),
  }));

  const totalDistanceMeters = Math.max(
    1,
    Math.round(rawSegments.reduce((sum, s) => sum + s.dist, 0))
  );
  const estimatedMinutes = Math.max(1, Math.round(totalDistanceMeters / (WALKING_SPEED_MPS * 60)));

  return {
    fromId: start.id,
    fromName: start.name,
    toId: end.id,
    toName: end.name,
    points,
    steps: roundedSteps,
    totalDistanceMeters,
    estimatedMinutes,
  };
}

export function sampleRouteAtProgress(
  points: RoutePoint[],
  progress: number
): { x: number; z: number; yaw: number } {
  if (points.length === 0) return { x: 0, z: 0, yaw: 0 };
  if (points.length === 1) return { x: points[0].x, z: points[0].z, yaw: 0 };

  const clamped = Math.max(0, Math.min(1, progress));
  const segLengths: number[] = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const len = Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
    segLengths.push(len);
    total += len;
  }
  if (total <= 0.0001) {
    return { x: points[0].x, z: points[0].z, yaw: 0 };
  }

  let target = clamped * total;
  for (let i = 0; i < segLengths.length; i++) {
    const len = segLengths[i];
    if (target <= len || i === segLengths.length - 1) {
      const t = len > 0 ? Math.max(0, Math.min(1, target / len)) : 0;
      const a = points[i];
      const b = points[i + 1];
      return {
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        yaw: Math.atan2(b.x - a.x, b.z - a.z),
      };
    }
    target -= len;
  }

  const last = points[points.length - 1];
  return { x: last.x, z: last.z, yaw: 0 };
}

export function listAllBuildingOptions() {
  return BUILDINGS.map((b) => ({ id: b.id, name: b.name, subtitle: b.use }));
}
