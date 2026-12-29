import assert from 'node:assert/strict';
import test from 'node:test';
import {
  countMeshStats,
  parseObjGeometry,
  serializeToDxf,
  serializeToObj,
  serializeToStl,
  type CadMeshPart,
} from './cadExporters';
import { createBackupBundle, formatSavedClock, parseBackupBundle } from './backupUtils';
import {
  INITIAL_ACADEMIC_DOC,
  INITIAL_ANALYTICS_ROWS,
  INITIAL_POSTER_CONFIG,
  INITIAL_SCHEDULED_POSTS,
  INITIAL_TRENDING_TOPICS,
  INITIAL_VIDEO_PROJECT,
} from '../data/seedData';

const CLEAN_PARTS: CadMeshPart[] = [
  {
    name: 'Pelat Dasar',
    layer: 'BASE',
    triangles: [
      { ax: 0, ay: 0, az: 0, bx: 2, by: 0, bz: 0, cx: 2, cy: 1, cz: 0 },
      { ax: 0, ay: 0, az: 0, bx: 2, by: 1, bz: 0, cx: 0, cy: 1, cz: 0 },
    ],
  },
];

test('serializeToDxf creates valid AutoCAD 3DFACE entities with Z-up mapping', () => {
  const dxf = serializeToDxf(CLEAN_PARTS, 100);
  assert.match(dxf, /SECTION\n2\nHEADER/);
  assert.match(dxf, /\$ACADVER\n1\nAC1015/);
  assert.match(dxf, /0\n3DFACE\n8\nBASE/);
  assert.match(dxf, /200\.0000/);
  assert.match(dxf, /100\.0000/);
  assert.match(dxf, /0\nEOF$/);
});

test('serializeToObj and parseObjGeometry round-trip triangle count and vertices', () => {
  const obj = serializeToObj(CLEAN_PARTS, 'Paviliun Uji', 1);
  assert.match(obj, /o Pelat_Dasar/);
  const parsed = parseObjGeometry(obj, 'fallback');
  assert.equal(parsed.name, 'Pelat_Dasar');
  assert.equal(parsed.triangles.length, 2);
  assert.equal(parsed.vertexCount, 6);
});

test('parseObjGeometry triangulates quads from AutoCAD/Blender exports', () => {
  const quadObj = [
    'o QuadWall',
    'v 0 0 0',
    'v 4 0 0',
    'v 4 3 0',
    'v 0 3 0',
    'f 1/1 2/2 3/3 4/4',
  ].join('\n');
  const parsed = parseObjGeometry(quadObj);
  assert.equal(parsed.name, 'QuadWall');
  assert.equal(parsed.triangles.length, 2);
  assert.equal(parsed.vertexCount, 4);
});

test('serializeToStl outputs ASCII STL solid with computed unit normal', () => {
  const stl = serializeToStl(CLEAN_PARTS, 'Paviliun', 1);
  assert.ok(stl.startsWith('solid Paviliun'));
  assert.match(stl, /facet normal 0\.0000 0\.0000 1\.0000/);
  assert.ok(stl.endsWith('endsolid Paviliun'));
  assert.equal(countMeshStats(CLEAN_PARTS).triangleCount, 2);
});

test('backup bundle serializes and rejects invalid payloads', () => {
  const bundle = createBackupBundle({
    project: INITIAL_VIDEO_PROJECT,
    posterConfig: INITIAL_POSTER_CONFIG,
    academicDoc: INITIAL_ACADEMIC_DOC,
    analyticsRows: INITIAL_ANALYTICS_ROWS,
    scheduledPosts: INITIAL_SCHEDULED_POSTS,
    topics: INITIAL_TRENDING_TOPICS,
  });
  const ok = parseBackupBundle(JSON.stringify(bundle));
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.data.project.title, INITIAL_VIDEO_PROJECT.title);
  }
  const bad = parseBackupBundle('{"app":"Other"}');
  assert.equal(bad.ok, false);
  assert.equal(formatSavedClock(null), 'Siap menyimpan');
});
