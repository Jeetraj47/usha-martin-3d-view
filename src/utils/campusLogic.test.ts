import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, DEFAULT_CUSTOM_MARKERS, PX_FROM_WX, PY_FROM_WZ, WX, WZ } from '../data/campusData';
import { computeCampusRoute, sampleRouteAtProgress } from './pathfinding';
import { searchCampusDirectory, validateMarkerInput } from './search';

test('coordinate conversions round-trip accurately', () => {
  const wx = WX(545);
  const wz = WZ(585);
  assert.ok(Math.abs(PX_FROM_WX(wx) - 545) < 0.0001);
  assert.ok(Math.abs(PY_FROM_WZ(wz) - 585) < 0.0001);
});

test('Dijkstra route connects Main Gate to Central Library along roads', () => {
  const route = computeCampusRoute('gate', 'library');
  assert.ok(route, 'route should be found');
  assert.equal(route.fromId, 'gate');
  assert.equal(route.toId, 'library');
  assert.ok(route.points.length >= 4, 'route should traverse intermediate road nodes');
  assert.ok(route.totalDistanceMeters > 100 && route.totalDistanceMeters < 600);
  assert.ok(route.estimatedMinutes >= 2);
  assert.equal(route.steps[route.steps.length - 1].instruction, 'Arrive at Central Library');
});

test('Dijkstra route connects every building to Dassam Block', () => {
  for (const b of BUILDINGS) {
    if (b.id === 'dassam') continue;
    const route = computeCampusRoute(b.id, 'dassam');
    assert.ok(route, `route from ${b.id} to dassam should exist`);
    assert.ok(route.totalDistanceMeters > 0);
  }
});

test('route connects a custom marker to a building and samples smoothly', () => {
  const marker = DEFAULT_CUSTOM_MARKERS[0];
  const route = computeCampusRoute(marker.id, 'baitarni', DEFAULT_CUSTOM_MARKERS);
  assert.ok(route, 'route from custom marker should resolve');
  const startPos = sampleRouteAtProgress(route.points, 0);
  const midPos = sampleRouteAtProgress(route.points, 0.5);
  const endPos = sampleRouteAtProgress(route.points, 1);
  assert.ok(Math.hypot(startPos.x - route.points[0].x, startPos.z - route.points[0].z) < 0.01);
  assert.ok(Math.hypot(endPos.x - route.points[route.points.length - 1].x, endPos.z - route.points[route.points.length - 1].z) < 0.01);
  assert.ok(Number.isFinite(midPos.x) && Number.isFinite(midPos.z) && Number.isFinite(midPos.yaw));
});

test('classroom and facility search finds room codes and lab names accurately', () => {
  const byCode = searchCampusDirectory('B-102');
  assert.ok(byCode.length > 0);
  assert.equal(byCode[0].kind, 'classroom');
  assert.equal(byCode[0].code, 'B-102');
  assert.equal(byCode[0].buildingId, 'baitarni');

  const byFacility = searchCampusDirectory('Anatomy');
  assert.ok(byFacility.some((r) => r.buildingId === 'amanat' && r.title.includes('Anatomy')));

  const byMarker = searchCampusDirectory('Freshers', DEFAULT_CUSTOM_MARKERS);
  assert.ok(byMarker.some((r) => r.kind === 'marker' && r.title.includes('Freshers')));
});

test('marker input validation blocks invalid names and out-of-bounds coordinates', () => {
  const badTitle = validateMarkerInput({ title: 'A', worldX: 0, worldZ: 0 });
  assert.equal(badTitle.ok, false);

  const badCoord = validateMarkerInput({ title: 'Valid Spot', worldX: 9999, worldZ: 0 });
  assert.equal(badCoord.ok, false);

  const valid = validateMarkerInput({
    title: '  <b>Library Bench</b>  ',
    category: 'study',
    description: 'Shaded bench near steps',
    worldX: 10,
    worldZ: -20,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.title, 'bLibrary Bench/b');
    assert.equal(valid.data.category, 'study');
  }
});
