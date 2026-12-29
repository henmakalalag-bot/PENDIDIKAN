import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Camera, ChevronDown, ChevronUp, Grid3X3, RotateCcw, Upload } from 'lucide-react';
import type { CadMaterialPreset, CadProjectSettings } from '../types/studio';
import {
  countMeshStats,
  parseObjGeometry,
  type CadMeshPart,
} from '../utils/cadExporters';
import {
  CAD_MODEL_CATALOG,
  buildCadAssembly,
  createCadMaterials,
  extractCadPartsFromGroup,
} from '../utils/cadModels';

interface CadViewport3DProps {
  settings: CadProjectSettings;
  onChange: (patch: Partial<CadProjectSettings>) => void;
  onPartsReady: (parts: CadMeshPart[], stats: { partCount: number; triangleCount: number }) => void;
  onSnapshotReady?: (captureFn: () => void) => void;
}

const MATERIAL_OPTIONS: Array<{ id: CadMaterialPreset; label: string; swatch: string }> = [
  { id: 'aluminum', label: 'Aluminium', swatch: '#c9cfd6' },
  { id: 'concrete', label: 'Beton', swatch: '#b8b5ae' },
  { id: 'slate', label: 'Baja Gelap', swatch: '#4b5563' },
  { id: 'copper', label: 'Tembaga', swatch: '#c27b52' },
];

export const CadViewport3D: React.FC<CadViewport3DProps> = ({
  settings,
  onChange,
  onPartsReady,
  onSnapshotReady,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dockOpen, setDockOpen] = useState(true);
  const [customObjParts, setCustomObjParts] = useState<CadMeshPart[] | null>(null);
  const [customObjName, setCustomObjName] = useState<string | null>(null);
  const [objError, setObjError] = useState<string | null>(null);
  const [webglFallback, setWebglFallback] = useState(false);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const onPartsReadyRef = useRef(onPartsReady);
  onPartsReadyRef.current = onPartsReady;
  const rebuildRef = useRef<(() => void) | null>(null);
  const resetCamRef = useRef<(() => void) | null>(null);
  const snapshotRef = useRef<(() => void) | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL cleanly without touching app logic or geometry
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) ?? '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(320, container.clientHeight);
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x11151b);
    scene.fog = new THREE.Fog(0x11151b, 18, 46);

    // Procedural studio environment map (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 3-point warm/cool studio lighting rig
    const hemiLight = new THREE.HemisphereLight(0xbdd3f2, 0x262930, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe6c2, 2.2);
    keyLight.position.set(7.5, 11, 6.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -8;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x88b4e8, 0.95);
    rimLight.position.set(-7, 5, -7);
    scene.add(rimLight);

    // Drafting ground grid & subtle contact floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshStandardMaterial({ color: 0x131820, roughness: 0.92, metalness: 0.05 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.015;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(24, 24, 0x4b5563, 0x232a35);
    grid.position.y = 0.005;
    scene.add(grid);

    const axes = new THREE.AxesHelper(2.2);
    axes.position.set(-6, 0.02, -6);
    scene.add(axes);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(8.2, 5.8, 8.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.35, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.6;
    controls.maxDistance = 26;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    let modelGroup = new THREE.Group();
    scene.add(modelGroup);

    const targetExplode = { value: settingsRef.current.explodedPct / 100 };
    const currentExplode = { value: targetExplode.value };
    const _vec = new THREE.Vector3();

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        // Smoothly damp exploded view separation
        const nextDiff = Math.abs(currentExplode.value - targetExplode.value);
        if (nextDiff > 0.002) {
          currentExplode.value = isSoftwareGl
            ? targetExplode.value
            : THREE.MathUtils.damp(currentExplode.value, targetExplode.value, 9, 1 / 60);
          modelGroup.children.forEach((child) => {
            const base = child.userData?.basePos as THREE.Vector3 | undefined;
            const dir = child.userData?.explodeDir as THREE.Vector3 | undefined;
            if (base && dir) {
              _vec.copy(dir).multiplyScalar(currentExplode.value);
              child.position.copy(base).add(_vec);
            }
          });
          if (Math.abs(currentExplode.value - targetExplode.value) > 0.002) {
            renderDirty = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };
    requestRenderRef.current = requestRender;

    const disposeGroup = (grp: THREE.Group) => {
      grp.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    };

    const rebuildAssembly = () => {
      scene.remove(modelGroup);
      disposeGroup(modelGroup);

      const s = settingsRef.current;
      grid.visible = s.showGrid;
      const palette = createCadMaterials(s.materialPreset);

      if (customObjParts && customObjParts.length > 0) {
        const grp = new THREE.Group();
        grp.name = customObjName ?? 'imported_obj';
        const verts: number[] = [];
        customObjParts.forEach((part) => {
          part.triangles.forEach((t) => {
            verts.push(t.ax, t.ay, t.az, t.bx, t.by, t.bz, t.cx, t.cy, t.cz);
          });
        });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
        geo.computeVertexNormals();
        geo.computeBoundingBox();
        if (geo.boundingBox) {
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          geo.boundingBox.getSize(size);
          geo.boundingBox.getCenter(center);
          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const fitScale = 4.2 / maxDim;
          geo.translate(-center.x, -geo.boundingBox.min.y, -center.z);
          geo.scale(fitScale, fitScale, fitScale);
        }
        const mesh = new THREE.Mesh(geo, palette.primary);
        mesh.name = customObjName ?? 'imported_model';
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = { layer: 'IMPORTED', basePos: new THREE.Vector3(0, 0, 0), explodeDir: new THREE.Vector3(0, 0, 0) };
        grp.add(mesh);
        modelGroup = grp;
      } else {
        modelGroup = buildCadAssembly(s.modelId, palette);
      }

      const uniformScale = Math.max(0.4, s.scalePct / 100);
      const heightScale = uniformScale * Math.max(0.5, s.heightPct / 100);
      modelGroup.scale.set(uniformScale, heightScale, uniformScale);

      targetExplode.value = s.explodedPct / 100;
      currentExplode.value = targetExplode.value;
      modelGroup.children.forEach((child) => {
        const base = child.userData?.basePos as THREE.Vector3 | undefined;
        const dir = child.userData?.explodeDir as THREE.Vector3 | undefined;
        if (base && dir) {
          child.position.copy(base).addScaledVector(dir, currentExplode.value);
        }
      });

      modelGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material instanceof THREE.Material) {
          (obj.material as THREE.MeshStandardMaterial).wireframe = s.wireframe;
        }
      });

      scene.add(modelGroup);

      // Report exact triangles & parts for DXF/OBJ/STL export
      const parts = extractCadPartsFromGroup(modelGroup);
      onPartsReadyRef.current(parts, countMeshStats(parts));
      requestRender();
    };

    rebuildRef.current = rebuildAssembly;
    resetCamRef.current = () => {
      camera.position.set(8.2, 5.8, 8.6);
      controls.target.set(0, 1.35, 0);
      controls.update();
      requestRender();
    };
    snapshotRef.current = () => {
      renderer.render(scene, camera);
      renderer.domElement.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${settingsRef.current.projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'model-3d'}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      }, 'image/png');
    };
    onSnapshotReady?.(() => snapshotRef.current?.());

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    rebuildAssembly();
    controls.addEventListener('change', requestRender);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(320, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      disposeGroup(modelGroup);
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      renderer.dispose();
    };
  }, [customObjParts, customObjName]);

  useEffect(() => {
    rebuildRef.current?.();
  }, [
    settings.modelId,
    settings.materialPreset,
    settings.scalePct,
    settings.heightPct,
    settings.explodedPct,
    settings.wireframe,
    settings.showGrid,
  ]);

  const handleImportObj = async (file: File) => {
    setObjError(null);
    try {
      const text = await file.text();
      const parsed = parseObjGeometry(text, file.name.replace(/\.obj$/i, ''));
      if (parsed.triangles.length === 0) {
        setObjError('Berkas .OBJ tidak berisi segitiga/bidang 3D yang valid.');
        return;
      }
      setCustomObjName(parsed.name);
      setCustomObjParts([{ name: parsed.name, layer: 'IMPORTED', triangles: parsed.triangles }]);
    } catch {
      setObjError('Gagal membaca berkas .OBJ. Pastikan formatnya ASCII Wavefront .obj.');
    }
  };

  const activeMeta = CAD_MODEL_CATALOG.find((m) => m.id === settings.modelId) ?? CAD_MODEL_CATALOG[0];

  return (
    <div className="relative h-[500px] w-full overflow-hidden rounded-xl border border-white/10 bg-[#11151b]">
      {webglFallback ? (
        <div className="flex h-full flex-col items-center justify-center p-8 text-center">
          <p className="text-sm font-semibold text-[#f4f5f7]">Pratinjau 3D tidak tersedia di perangkat ini</p>
          <p className="mt-1 max-w-md text-xs text-[#9ba1a6]">
            Aktifkan akselerasi grafis (WebGL) pada peramban. Anda tetap dapat mengunduh berkas AutoCAD .DXF, .OBJ, dan .STL secara normal.
          </p>
        </div>
      ) : (
        <div ref={mountRef} className="h-full w-full" data-testid="cad-3d-canvas-mount" />
      )}

      {/* Minimal Top-Left Viewport Label */}
      <div className="pointer-events-none absolute left-4 top-4 z-10 rounded-md border border-white/10 bg-[#0e1013]/85 px-3 py-2">
        <p className="text-xs font-semibold text-[#f4f5f7]">
          {customObjName ? `Impor: ${customObjName}` : activeMeta.name}
        </p>
        <p className="text-[11px] text-[#9ba1a6]">
          Seret untuk putar · Gulir untuk zoom · {settings.unit.toUpperCase()}
        </p>
      </div>

      {objError && (
        <div className="absolute left-4 right-4 top-20 z-20 rounded-md border border-[#e5484d]/40 bg-[#2a1215] px-3 py-2 text-xs text-[#ffb3b6]">
          {objError}
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div className="absolute bottom-3 left-1/2 z-20 w-[min(920px,95%)] -translate-x-1/2">
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setDockOpen((o) => !o)}
            className="flex items-center gap-1 rounded-t-md border border-b-0 border-white/15 bg-[#15181c] px-3 py-1 text-[11px] font-medium text-[#d4d8dd] hover:text-white"
          >
            {dockOpen ? <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" /> : <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{dockOpen ? 'Sembunyikan Kontrol 3D' : 'Tampilkan Kontrol 3D'}</span>
          </button>
        </div>

        {dockOpen && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/12 bg-[#15181c]/95 px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-[#9ba1a6]">
                <span className="whitespace-nowrap">Pisah Komponen</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={settings.explodedPct}
                  onChange={(e) => onChange({ explodedPct: Number(e.target.value) })}
                  className="w-20 accent-[#e5484d]"
                />
                <span className="w-8 font-mono text-[11px] text-[#f4f5f7] tabular-nums">{settings.explodedPct}%</span>
              </label>

              <div className="flex items-center gap-1.5 border-l border-white/10 pl-3">
                {MATERIAL_OPTIONS.map((mat) => (
                  <button
                    key={mat.id}
                    type="button"
                    title={mat.label}
                    aria-label={`Material ${mat.label}`}
                    onClick={() => onChange({ materialPreset: mat.id })}
                    className={`h-5 w-5 rounded-full border transition-transform ${
                      settings.materialPreset === mat.id
                        ? 'scale-110 border-white ring-1 ring-[#e5484d]'
                        : 'border-white/25 hover:scale-105'
                    }`}
                    style={{ backgroundColor: mat.swatch }}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".obj"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleImportObj(file);
                  e.target.value = '';
                }}
              />
              {customObjParts && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomObjParts(null);
                    setCustomObjName(null);
                  }}
                  className="rounded border border-white/12 px-2.5 py-1 text-[11px] text-[#ffd28a] hover:bg-white/8 whitespace-nowrap"
                >
                  Kembali ke Model Bawaan
                </button>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1 rounded border border-white/12 px-2.5 py-1 text-[11px] text-[#f4f5f7] hover:bg-white/8 whitespace-nowrap"
              >
                <Upload className="h-3 w-3" aria-hidden="true" />
                Impor .OBJ
              </button>
              <button
                type="button"
                onClick={() => onChange({ wireframe: !settings.wireframe })}
                aria-pressed={settings.wireframe}
                className={`rounded border px-2.5 py-1 text-[11px] whitespace-nowrap ${
                  settings.wireframe
                    ? 'border-[#e5484d] bg-[#e5484d]/15 text-white'
                    : 'border-white/12 text-[#d4d8dd] hover:bg-white/8'
                }`}
              >
                Wireframe
              </button>
              <button
                type="button"
                onClick={() => onChange({ showGrid: !settings.showGrid })}
                aria-pressed={settings.showGrid}
                aria-label="Tampilkan atau sembunyikan grid"
                className={`flex items-center gap-1 rounded border px-2 py-1 text-[11px] ${
                  settings.showGrid
                    ? 'border-white/25 bg-white/10 text-white'
                    : 'border-white/12 text-[#9ba1a6] hover:bg-white/8'
                }`}
              >
                <Grid3X3 className="h-3 w-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => resetCamRef.current?.()}
                aria-label="Reset sudut kamera"
                className="flex items-center gap-1 rounded border border-white/12 px-2 py-1 text-[11px] text-[#d4d8dd] hover:bg-white/8"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => snapshotRef.current?.()}
                className="flex items-center gap-1 rounded bg-[#e5484d] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#d1343c] whitespace-nowrap"
              >
                <Camera className="h-3 w-3" aria-hidden="true" />
                Foto 3D
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
