import * as THREE from 'three';
import type { CadMaterialPreset, CadModelId } from '../types/studio';
import type { CadMeshPart, CadTriangle } from './cadExporters';

export interface CadModelMeta {
  id: CadModelId;
  name: string;
  category: string;
  description: string;
  eduNote: string;
  defaultDimLabel: string;
}

export const CAD_MODEL_CATALOG: CadModelMeta[] = [
  {
    id: 'campus-pavilion',
    name: 'Paviliun Belajar Modern',
    category: 'Arsitektur',
    description: 'Struktur ruang belajar terbuka dengan fondasi bertingkat, kolom utama, kisi atap peneduh, dan bangku diskusi.',
    eduNote: 'Contoh ideal untuk tugas arsitektur, teknik sipil, atau presentasi desain fasilitas kampus di AutoCAD 3D.',
    defaultDimLabel: '12 × 8 × 5 m',
  },
  {
    id: 'studio-camera-rig',
    name: 'Rig Kamera Media Edukasi',
    category: 'Media & Film',
    description: 'Rakitan kamera produksi dengan tripod dasar, bodi kamera, lensa bertingkat, matte box, handle atas, dan monitor lipat.',
    eduNote: 'Memperkenalkan anatomi perangkat sinematografi dalam pembelajaran multimedia dan produksi video.',
    defaultDimLabel: '1.2 × 1.1 × 1.8 m',
  },
  {
    id: 'gear-mechanism',
    name: 'Mekanisme Roda Gigi Edukasi',
    category: 'Teknik Mesin',
    description: 'Pasangan roda gigi berprofil gigi presisi di atas pelat dasar dengan poros baja dan collar penyangga.',
    eduNote: 'Membantu memahami rasio transmisi gigi dan konstruksi mekanis dasar sebelum masuk ke AutoCAD Mechanical.',
    defaultDimLabel: '420 × 240 × 120 mm',
  },
  {
    id: 'solar-lamp',
    name: 'Lampu Taman Tenaga Surya',
    category: 'Energi Terbarukan',
    description: 'Tiang penerangan kampus berpelat angkur, batang tirus, lengan lampu, rangka panel surya miring, dan rumah LED.',
    eduNote: 'Referensi desain sarana ramah lingkungan untuk proyek STEM, teknik elektro, dan tata kota.',
    defaultDimLabel: '1.1 × 0.8 × 4.2 m',
  },
  {
    id: 'bridge-truss',
    name: 'Struktur Jembatan Rangka',
    category: 'Teknik Sipil',
    description: 'Dek jembatan dengan tumpuan abutment, rangka segitiga penahan beban di kedua sisi, dan balok pengaku atas.',
    eduNote: 'Memvisualisasikan distribusi gaya tekan dan tarik pada rangka batang Warren/Pratt secara nyata.',
    defaultDimLabel: '14 × 4 × 3.2 m',
  },
];

interface MaterialPalette {
  primary: THREE.MeshStandardMaterial;
  secondary: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
}

export function createCadMaterials(preset: CadMaterialPreset): MaterialPalette {
  if (preset === 'concrete') {
    return {
      primary: new THREE.MeshStandardMaterial({ color: 0xb8b5ae, roughness: 0.86, metalness: 0.04 }),
      secondary: new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.42, metalness: 0.65 }),
      accent: new THREE.MeshStandardMaterial({ color: 0xc28a4f, roughness: 0.62, metalness: 0.12 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0x9ec5e0, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.45 }),
    };
  }
  if (preset === 'slate') {
    return {
      primary: new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.48, metalness: 0.45 }),
      secondary: new THREE.MeshStandardMaterial({ color: 0x1f252e, roughness: 0.28, metalness: 0.8 }),
      accent: new THREE.MeshStandardMaterial({ color: 0xe5484d, roughness: 0.36, metalness: 0.25 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0x8bb8e0, roughness: 0.1, metalness: 0.15, transparent: true, opacity: 0.42 }),
    };
  }
  if (preset === 'copper') {
    return {
      primary: new THREE.MeshStandardMaterial({ color: 0xc27b52, roughness: 0.26, metalness: 0.88 }),
      secondary: new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.56, metalness: 0.55 }),
      accent: new THREE.MeshStandardMaterial({ color: 0xe6d3b3, roughness: 0.4, metalness: 0.65 }),
      glass: new THREE.MeshPhysicalMaterial({ color: 0xbfd7ea, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.45 }),
    };
  }
  // aluminum default
  return {
    primary: new THREE.MeshStandardMaterial({ color: 0xc9cfd6, roughness: 0.24, metalness: 0.86 }),
    secondary: new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.62, metalness: 0.25 }),
    accent: new THREE.MeshStandardMaterial({ color: 0xd97742, roughness: 0.35, metalness: 0.45 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x9ec5e0, roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.42 }),
  };
}

function registerPart(group: THREE.Group, mesh: THREE.Object3D, name: string, layer: string, explodeDir: THREE.Vector3): void {
  mesh.name = name;
  mesh.userData = {
    layer,
    basePos: mesh.position.clone(),
    explodeDir: explodeDir.clone(),
  };
  mesh.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  group.add(mesh);
}

function makeGearGeometry(teeth: number, outerR: number, innerR: number, holeR: number, thickness: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.18;
    const a2 = a0 + step * 0.32;
    const a3 = a0 + step * 0.58;
    const a4 = a0 + step * 0.72;
    const pts: Array<[number, number]> = [
      [Math.cos(a0) * innerR, Math.sin(a0) * innerR],
      [Math.cos(a1) * outerR, Math.sin(a1) * outerR],
      [Math.cos(a2) * outerR, Math.sin(a2) * outerR],
      [Math.cos(a3) * innerR, Math.sin(a3) * innerR],
      [Math.cos(a4) * innerR, Math.sin(a4) * innerR],
    ];
    if (i === 0) shape.moveTo(pts[0][0], pts[0][1]);
    pts.forEach(([x, y], idx) => {
      if (i !== 0 || idx > 0) shape.lineTo(x, y);
    });
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.08,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export function buildCadAssembly(modelId: CadModelId, palette: MaterialPalette): THREE.Group {
  const group = new THREE.Group();
  group.name = modelId;

  switch (modelId) {
    case 'campus-pavilion': {
      // Raised plinth base
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.32, 3.8), palette.secondary);
      plinth.position.set(0, 0.16, 0);
      registerPart(group, plinth, 'fondasi_plinth', 'STRUCTURE', new THREE.Vector3(0, -0.5, 0));

      // Front entry step
      const step = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 0.55), palette.primary);
      step.position.set(0, 0.08, 2.15);
      registerPart(group, step, 'tangga_masuk', 'STRUCTURE', new THREE.Vector3(0, -0.2, 0.8));

      // 6 structural columns
      const colPositions: Array<[number, number]> = [
        [-2.35, -1.4], [0, -1.4], [2.35, -1.4],
        [-2.35, 1.4], [0, 1.4], [2.35, 1.4],
      ];
      colPositions.forEach(([x, z], idx) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.25, 16), palette.primary);
        col.position.set(x, 1.445, z);
        registerPart(group, col, `kolom_${idx + 1}`, 'COLUMNS', new THREE.Vector3(x * 0.15, 0.15, z * 0.25));
      });

      // Acoustic back wall & glass partition
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.1, 0.14), palette.primary);
      backWall.position.set(0, 1.37, -1.45);
      registerPart(group, backWall, 'dinding_belakang', 'WALLS', new THREE.Vector3(0, 0.2, -1.1));

      const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.85, 2.4), palette.glass);
      sideGlass.position.set(-2.35, 1.35, 0);
      registerPart(group, sideGlass, 'partisi_kaca', 'GLAZING', new THREE.Vector3(-0.9, 0.2, 0));

      // Study table & bench
      const table = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.9), palette.accent);
      table.position.set(0.3, 0.98, 0.15);
      registerPart(group, table, 'meja_belajar', 'FURNITURE', new THREE.Vector3(0.2, 0.5, 0.4));

      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.64, 0.72), palette.secondary);
      legL.position.set(-0.62, 0.64, 0.15);
      registerPart(group, legL, 'kaki_meja_kiri', 'FURNITURE', new THREE.Vector3(-0.2, 0.1, 0.3));

      const legR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.64, 0.72), palette.secondary);
      legR.position.set(1.22, 0.64, 0.15);
      registerPart(group, legR, 'kaki_meja_kanan', 'FURNITURE', new THREE.Vector3(0.5, 0.1, 0.3));

      // Cantilevered main roof slab
      const roof = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.22, 4.4), palette.secondary);
      roof.position.set(0, 2.68, 0.12);
      registerPart(group, roof, 'atap_utama', 'ROOF', new THREE.Vector3(0, 1.25, 0));

      // Skylight louver blades
      const louverGroup = new THREE.Group();
      for (let i = -4; i <= 4; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 3.9), palette.accent);
        blade.position.set(i * 0.52, 2.86, 0.12);
        louverGroup.add(blade);
      }
      registerPart(group, louverGroup, 'kisi_peneduh_atap', 'ROOF_LOUVER', new THREE.Vector3(0, 1.9, 0));
      break;
    }

    case 'studio-camera-rig': {
      // Tripod hub & 3 legs
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.24, 18), palette.secondary);
      hub.position.set(0, 1.35, 0);
      registerPart(group, hub, 'tripod_head', 'TRIPOD', new THREE.Vector3(0, -0.1, 0));

      for (let i = 0; i < 3; i++) {
        const angle = (i * Math.PI * 2) / 3 + Math.PI / 6;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.035, 1.62, 12), palette.primary);
        leg.position.set(Math.cos(angle) * 0.52, 0.69, Math.sin(angle) * 0.52);
        leg.rotation.z = Math.cos(angle) * 0.55;
        leg.rotation.x = -Math.sin(angle) * 0.55;
        registerPart(group, leg, `kaki_tripod_${i + 1}`, 'TRIPOD', new THREE.Vector3(Math.cos(angle) * 0.6, -0.35, Math.sin(angle) * 0.6));
      }

      // Fluid head mounting plate
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 0.6), palette.accent);
      plate.position.set(0, 1.54, 0);
      registerPart(group, plate, 'pelat_kamera', 'CAMERA_BODY', new THREE.Vector3(0, 0.2, 0));

      // Main cinema camera body
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.85, 0.82), palette.secondary);
      body.position.set(-0.22, 2.02, 0);
      registerPart(group, body, 'bodi_kamera', 'CAMERA_BODY', new THREE.Vector3(-0.3, 0.55, 0));

      // Telephoto lens barrel
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 1.15, 24), palette.primary);
      lens.rotation.z = Math.PI / 2;
      lens.position.set(1.08, 2.02, 0);
      registerPart(group, lens, 'lensa_utama', 'OPTICS', new THREE.Vector3(1.15, 0.55, 0));

      // Front glass element
      const glassEl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 24), palette.glass);
      glassEl.rotation.z = Math.PI / 2;
      glassEl.position.set(1.66, 2.02, 0);
      registerPart(group, glassEl, 'kaca_lensa', 'OPTICS', new THREE.Vector3(1.55, 0.55, 0));

      // Matte box hood
      const matte = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.82, 1.04), palette.secondary);
      matte.position.set(1.86, 2.02, 0);
      registerPart(group, matte, 'matte_box', 'ACCESSORIES', new THREE.Vector3(1.9, 0.65, 0));

      // Top carry handle
      const handle = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.18), palette.accent);
      handle.position.set(-0.18, 2.74, 0);
      registerPart(group, handle, 'handle_atas', 'ACCESSORIES', new THREE.Vector3(0, 1.35, 0));

      const riser = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.16), palette.primary);
      riser.position.set(-0.55, 2.55, 0);
      registerPart(group, riser, 'penyangga_handle', 'ACCESSORIES', new THREE.Vector3(-0.2, 1.05, 0));

      // Side director monitor
      const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.07), palette.primary);
      monitor.position.set(-0.1, 2.15, 0.68);
      monitor.rotation.y = -0.35;
      registerPart(group, monitor, 'monitor_sutradara', 'ACCESSORIES', new THREE.Vector3(0, 0.6, 1.05));
      break;
    }

    case 'gear-mechanism': {
      // Machined base plate
      const base = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.28, 2.5), palette.secondary);
      base.position.set(0, 0.14, 0);
      registerPart(group, base, 'pelat_dasar', 'BASE', new THREE.Vector3(0, -0.55, 0));

      // Shaft 1 & bearing collar
      const shaft1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.5, 24), palette.primary);
      shaft1.position.set(-1.12, 1.03, 0);
      registerPart(group, shaft1, 'poros_utama', 'SHAFTS', new THREE.Vector3(-0.5, 0.45, 0));

      const collar1 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 0.26, 24), palette.accent);
      collar1.position.set(-1.12, 0.41, 0);
      registerPart(group, collar1, 'collar_utama', 'BEARINGS', new THREE.Vector3(-0.5, -0.1, 0));

      // Main large gear (16 teeth)
      const gear1Geo = makeGearGeometry(16, 1.48, 1.18, 0.26, 0.44);
      const gear1 = new THREE.Mesh(gear1Geo, palette.primary);
      gear1.rotation.x = Math.PI / 2;
      gear1.position.set(-1.12, 1.05, 0);
      registerPart(group, gear1, 'roda_gigi_besar', 'GEARS', new THREE.Vector3(-0.85, 1.15, 0));

      // Shaft 2 & collar
      const shaft2 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.5, 24), palette.primary);
      shaft2.position.set(1.06, 1.03, 0);
      registerPart(group, shaft2, 'poros_kedua', 'SHAFTS', new THREE.Vector3(0.5, 0.45, 0));

      const collar2 = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.26, 24), palette.accent);
      collar2.position.set(1.06, 0.41, 0);
      registerPart(group, collar2, 'collar_kedua', 'BEARINGS', new THREE.Vector3(0.5, -0.1, 0));

      // Driven pinion gear (10 teeth)
      const gear2Geo = makeGearGeometry(10, 0.96, 0.68, 0.22, 0.44);
      const gear2 = new THREE.Mesh(gear2Geo, palette.accent);
      gear2.rotation.x = Math.PI / 2;
      gear2.rotation.z = Math.PI / 10;
      gear2.position.set(1.06, 1.05, 0);
      registerPart(group, gear2, 'roda_gigi_pinion', 'GEARS', new THREE.Vector3(0.95, 1.15, 0));

      // Top retaining caps
      const cap1 = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 6), palette.secondary);
      cap1.position.set(-1.12, 1.84, 0);
      registerPart(group, cap1, 'mur_pengunci_1', 'FASTENERS', new THREE.Vector3(-0.5, 1.8, 0));

      const cap2 = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.14, 6), palette.secondary);
      cap2.position.set(1.06, 1.84, 0);
      registerPart(group, cap2, 'mur_pengunci_2', 'FASTENERS', new THREE.Vector3(0.5, 1.8, 0));
      break;
    }

    case 'solar-lamp': {
      // Anchor flange
      const flange = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 1.1), palette.secondary);
      flange.position.set(0, 0.07, 0);
      registerPart(group, flange, 'pelat_angkur', 'BASE', new THREE.Vector3(0, -0.5, 0));

      // Tapered mast using Lathe profile
      const mastPts = [
        new THREE.Vector2(0.18, 0),
        new THREE.Vector2(0.14, 1.4),
        new THREE.Vector2(0.09, 3.85),
        new THREE.Vector2(0.07, 3.85),
      ];
      const mast = new THREE.Mesh(new THREE.LatheGeometry(mastPts, 20), palette.primary);
      mast.position.set(0, 0.14, 0);
      registerPart(group, mast, 'tiang_utama', 'POLE', new THREE.Vector3(0, 0, 0));

      // Luminaire bracket arm
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.09, 0.12), palette.secondary);
      arm.position.set(0.65, 3.65, 0);
      registerPart(group, arm, 'lengan_lampu', 'LIGHTING', new THREE.Vector3(0.75, 0.25, 0));

      // LED housing
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.36), palette.accent);
      lamp.position.set(1.35, 3.58, 0);
      registerPart(group, lamp, 'rumah_lampu_led', 'LIGHTING', new THREE.Vector3(1.2, 0.1, 0));

      // Battery enclosure box
      const battery = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.32), palette.secondary);
      battery.position.set(0, 2.75, 0.22);
      registerPart(group, battery, 'box_baterai', 'ELECTRICAL', new THREE.Vector3(0, 0.2, 0.75));

      // Tilted solar frame & glass cell surface
      const solarFrame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.07, 1.05), palette.primary);
      solarFrame.position.set(-0.08, 4.18, 0);
      solarFrame.rotation.z = 0.28;
      registerPart(group, solarFrame, 'rangka_panel_surya', 'SOLAR', new THREE.Vector3(0, 1.15, 0));

      const solarCell = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 0.9), palette.glass);
      solarCell.position.set(-0.09, 4.24, 0);
      solarCell.rotation.z = 0.28;
      registerPart(group, solarCell, 'modul_sel_surya', 'SOLAR', new THREE.Vector3(0, 1.55, 0));
      break;
    }

    case 'bridge-truss': {
      // Concrete abutment piers
      [-2.5, 2.5].forEach((x, idx) => {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.92, 2.4), palette.secondary);
        pier.position.set(x, 0.46, 0);
        registerPart(group, pier, `tumpuan_${idx + 1}`, 'FOUNDATION', new THREE.Vector3(x * 0.2, -0.5, 0));
      });

      // Bridge roadway deck slab
      const deck = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.2, 2.15), palette.primary);
      deck.position.set(0, 1.02, 0);
      registerPart(group, deck, 'pelat_lantai_jembatan', 'DECK', new THREE.Vector3(0, 0, 0));

      // Side truss chords & diagonal web members
      [-0.98, 0.98].forEach((z, sideIdx) => {
        const sideGroup = new THREE.Group();
        const topChord = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 0.14), palette.accent);
        topChord.position.set(0, 2.38, z);
        sideGroup.add(topChord);

        const bottomChord = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 0.14), palette.secondary);
        bottomChord.position.set(0, 1.15, z);
        sideGroup.add(bottomChord);

        for (let i = 0; i < 4; i++) {
          const xStart = -2.2 + i * 1.1;
          const diag = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.48, 0.1), palette.primary);
          diag.position.set(xStart + 0.55, 1.76, z);
          diag.rotation.z = i % 2 === 0 ? -0.45 : 0.45;
          sideGroup.add(diag);
        }
        registerPart(group, sideGroup, `rangka_sisi_${sideIdx + 1}`, 'TRUSS', new THREE.Vector3(0, 0.55, z * 0.85));
      });

      // Overhead cross-bracing beams
      const braceGroup = new THREE.Group();
      [-2.1, -0.7, 0.7, 2.1].forEach((x) => {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 2.08), palette.secondary);
        beam.position.set(x, 2.38, 0);
        braceGroup.add(beam);
      });
      registerPart(group, braceGroup, 'balok_pengaku_atas', 'BRACING', new THREE.Vector3(0, 1.4, 0));
      break;
    }
  }

  return group;
}

export function extractCadPartsFromGroup(group: THREE.Group): CadMeshPart[] {
  group.updateMatrixWorld(true);
  const parts: CadMeshPart[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();

  group.children.forEach((child) => {
    const layer = typeof child.userData?.layer === 'string' ? child.userData.layer : 'MODEL_3D';
    const triangles: CadTriangle[] = [];
    child.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const geo = obj.geometry;
      const pos = geo.getAttribute('position');
      if (!pos) return;
      const index = geo.getIndex();
      const matWorld = obj.matrixWorld;

      const pushTri = (i0: number, i1: number, i2: number) => {
        a.fromBufferAttribute(pos, i0).applyMatrix4(matWorld);
        b.fromBufferAttribute(pos, i1).applyMatrix4(matWorld);
        c.fromBufferAttribute(pos, i2).applyMatrix4(matWorld);
        triangles.push({
          ax: a.x, ay: a.y, az: a.z,
          bx: b.x, by: b.y, bz: b.z,
          cx: c.x, cy: c.y, cz: c.z,
        });
      };

      if (index) {
        for (let i = 0; i + 2 < index.count; i += 3) {
          pushTri(index.getX(i), index.getX(i + 1), index.getX(i + 2));
        }
      } else {
        for (let i = 0; i + 2 < pos.count; i += 3) {
          pushTri(i, i + 1, i + 2);
        }
      }
    });

    if (triangles.length > 0) {
      parts.push({ name: child.name || layer, layer, triangles });
    }
  });

  return parts;
}
