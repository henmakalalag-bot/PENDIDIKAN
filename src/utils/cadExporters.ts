export interface CadTriangle {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  cx: number;
  cy: number;
  cz: number;
}

export interface CadMeshPart {
  name: string;
  layer: string;
  triangles: CadTriangle[];
}

export interface ParsedObjMesh {
  name: string;
  triangles: CadTriangle[];
  vertexCount: number;
}

function fmt(n: number): string {
  if (!Number.isFinite(n)) return '0.0000';
  return (Math.abs(n) < 1e-6 ? 0 : n).toFixed(4);
}

function safeLayer(name: string): string {
  return (name || 'MODEL_3D').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 31) || 'MODEL_3D';
}

function computeNormal(t: CadTriangle): { nx: number; ny: number; nz: number } {
  const ux = t.bx - t.ax;
  const uy = t.by - t.ay;
  const uz = t.bz - t.az;
  const vx = t.cx - t.ax;
  const vy = t.cy - t.ay;
  const vz = t.cz - t.az;
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-8) return { nx: 0, ny: 0, nz: 1 };
  return { nx: nx / len, ny: ny / len, nz: nz / len };
}

/**
 * Generates an AutoCAD-compatible ASCII DXF using 3DFACE entities organized by layer.
 * Uses Z-up coordinates matching AutoCAD's default World Coordinate System (WCS).
 */
export function serializeToDxf(parts: CadMeshPart[], scale = 1): string {
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const lines: string[] = [
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$ACADVER',
    '1', 'AC1015',
    '9', '$INSUNITS',
    '70', safeScale >= 100 ? '4' : '6',
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'ENTITIES',
  ];

  for (const part of parts) {
    const layer = safeLayer(part.layer || part.name);
    for (const tri of part.triangles) {
      // Map Three.js Y-up (x, y, z) -> AutoCAD Z-up (x, -z, y)
      const ax = tri.ax * safeScale;
      const ay = -tri.az * safeScale;
      const az = tri.ay * safeScale;
      const bx = tri.bx * safeScale;
      const by = -tri.bz * safeScale;
      const bz = tri.by * safeScale;
      const cx = tri.cx * safeScale;
      const cy = -tri.cz * safeScale;
      const cz = tri.cy * safeScale;

      lines.push(
        '0', '3DFACE',
        '8', layer,
        '10', fmt(ax), '20', fmt(ay), '30', fmt(az),
        '11', fmt(bx), '21', fmt(by), '31', fmt(bz),
        '12', fmt(cx), '22', fmt(cy), '32', fmt(cz),
        '13', fmt(cx), '23', fmt(cy), '33', fmt(cz),
      );
    }
  }

  lines.push('0', 'ENDSEC', '0', 'EOF');
  return lines.join('\n');
}

/**
 * Generates a Wavefront .OBJ file grouped by named objects.
 */
export function serializeToObj(parts: CadMeshPart[], projectName = 'HM Creatife 3D', scale = 1): string {
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const out: string[] = [
    `# Exported from HM Creatife Studio`,
    `# Project: ${projectName}`,
    '',
  ];
  let vertexOffset = 1;

  for (const part of parts) {
    out.push(`o ${safeLayer(part.name)}`);
    for (const tri of part.triangles) {
      out.push(`v ${fmt(tri.ax * safeScale)} ${fmt(tri.ay * safeScale)} ${fmt(tri.az * safeScale)}`);
      out.push(`v ${fmt(tri.bx * safeScale)} ${fmt(tri.by * safeScale)} ${fmt(tri.bz * safeScale)}`);
      out.push(`v ${fmt(tri.cx * safeScale)} ${fmt(tri.cy * safeScale)} ${fmt(tri.cz * safeScale)}`);
      out.push(`f ${vertexOffset} ${vertexOffset + 1} ${vertexOffset + 2}`);
      vertexOffset += 3;
    }
    out.push('');
  }

  return out.join('\n');
}

/**
 * Generates an ASCII .STL file with unit facet normals suitable for 3D printing and CAD review.
 */
export function serializeToStl(parts: CadMeshPart[], solidName = 'hm_model', scale = 1): string {
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const headerName = safeLayer(solidName);
  const out: string[] = [`solid ${headerName}`];

  for (const part of parts) {
    for (const tri of part.triangles) {
      const scaled: CadTriangle = {
        ax: tri.ax * safeScale,
        ay: tri.ay * safeScale,
        az: tri.az * safeScale,
        bx: tri.bx * safeScale,
        by: tri.by * safeScale,
        bz: tri.bz * safeScale,
        cx: tri.cx * safeScale,
        cy: tri.cy * safeScale,
        cz: tri.cz * safeScale,
      };
      const n = computeNormal(scaled);
      out.push(
        `  facet normal ${fmt(n.nx)} ${fmt(n.ny)} ${fmt(n.nz)}`,
        '    outer loop',
        `      vertex ${fmt(scaled.ax)} ${fmt(scaled.ay)} ${fmt(scaled.az)}`,
        `      vertex ${fmt(scaled.bx)} ${fmt(scaled.by)} ${fmt(scaled.bz)}`,
        `      vertex ${fmt(scaled.cx)} ${fmt(scaled.cy)} ${fmt(scaled.cz)}`,
        '    endloop',
        '  endfacet',
      );
    }
  }

  out.push(`endsolid ${headerName}`);
  return out.join('\n');
}

/**
 * Parses a standard ASCII Wavefront .OBJ file exported from AutoCAD, Blender, or SketchUp.
 */
export function parseObjGeometry(rawText: string, fallbackName = 'Imported OBJ'): ParsedObjMesh {
  const verts: Array<[number, number, number]> = [];
  const triangles: CadTriangle[] = [];
  let name = fallbackName;

  const lines = rawText.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('o ') && name === fallbackName) {
      name = line.slice(2).trim() || fallbackName;
      continue;
    }
    if (line.startsWith('v ')) {
      const parts = line.split(/\s+/);
      if (parts.length >= 4) {
        const x = Number(parts[1]);
        const y = Number(parts[2]);
        const z = Number(parts[3]);
        if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
          verts.push([x, y, z]);
        }
      }
      continue;
    }
    if (line.startsWith('f ')) {
      const tokens = line.split(/\s+/).slice(1);
      const idxs: number[] = [];
      for (const tok of tokens) {
        const rawIdx = Number(tok.split('/')[0]);
        if (!Number.isInteger(rawIdx) || rawIdx === 0) continue;
        const idx = rawIdx > 0 ? rawIdx - 1 : verts.length + rawIdx;
        if (idx >= 0 && idx < verts.length) idxs.push(idx);
      }
      // Fan-triangulate polygons (quads / ngons)
      for (let i = 1; i + 1 < idxs.length; i++) {
        const a = verts[idxs[0]];
        const b = verts[idxs[i]];
        const c = verts[idxs[i + 1]];
        triangles.push({
          ax: a[0], ay: a[1], az: a[2],
          bx: b[0], by: b[1], bz: b[2],
          cx: c[0], cy: c[1], cz: c[2],
        });
      }
    }
  }

  return {
    name,
    triangles,
    vertexCount: verts.length,
  };
}

export function countMeshStats(parts: CadMeshPart[]): { partCount: number; triangleCount: number } {
  let triangleCount = 0;
  for (const part of parts) {
    triangleCount += part.triangles.length;
  }
  return { partCount: parts.length, triangleCount };
}
