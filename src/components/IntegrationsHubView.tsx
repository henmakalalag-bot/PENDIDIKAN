import React, { useCallback, useRef, useState } from 'react';
import {
  Box,
  Download,
  FileSpreadsheet,
  FileText,
  Presentation,
  Loader2,
} from 'lucide-react';
import { useAccess } from '../contexts/AccessContext';
import type {
  AcademicDocument,
  AnalyticsVideoRow,
  CadProjectSettings,
  ScheduledPost,
  VideoProject,
} from '../types/studio';
import {
  serializeToDxf,
  serializeToObj,
  serializeToStl,
  type CadMeshPart,
} from '../utils/cadExporters';
import { CAD_MODEL_CATALOG } from '../utils/cadModels';
import {
  exportAcademicDocx,
  exportAcademicPptx,
  exportStudioWorkbookXlsx,
  exportVideoPptx,
  exportVideoScriptDocx,
} from '../utils/officeExporters';
import { downloadTextFile, slugifyFilename } from '../utils/videoExporter';
import { CadViewport3D } from './CadViewport3D';
import { ToolGuideBar } from './ToolGuideBar';

interface IntegrationsHubViewProps {
  project: VideoProject;
  academicDoc: AcademicDocument;
  analyticsRows: AnalyticsVideoRow[];
  scheduledPosts: ScheduledPost[];
  cadSettings: CadProjectSettings;
  setCadSettings: React.Dispatch<React.SetStateAction<CadProjectSettings>>;
}

export const IntegrationsHubView: React.FC<IntegrationsHubViewProps> = ({
  project,
  academicDoc,
  analyticsRows,
  scheduledPosts,
  cadSettings,
  setCadSettings,
}) => {
  const { consumeCommand } = useAccess();
  const [subTab, setSubTab] = useState<'office' | 'cad'>('office');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
  const cadPartsRef = useRef<CadMeshPart[]>([]);
  const [cadStats, setCadStats] = useState({ partCount: 0, triangleCount: 0 });

  const handlePartsReady = useCallback(
    (parts: CadMeshPart[], stats: { partCount: number; triangleCount: number }) => {
      cadPartsRef.current = parts;
      setCadStats(stats);
    },
    [],
  );

  const updateCad = (patch: Partial<CadProjectSettings>) => {
    setCadSettings((prev) => ({ ...prev, ...patch }));
  };

  const runOfficeExport = async (key: string, label: string, fn: () => Promise<string> | string) => {
    const allowed = await consumeCommand(label);
    if (!allowed) return;
    setBusyKey(key);
    setNotice(null);
    try {
      const filename = await fn();
      setNotice({ type: 'info', text: `Berkas berhasil diunduh: ${filename}` });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal membuat berkas Microsoft Office.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleExportCad = async (format: 'dxf' | 'obj' | 'stl') => {
    const parts = cadPartsRef.current;
    if (parts.length === 0) {
      setNotice({ type: 'error', text: 'Model 3D belum siap. Tunggu sebentar lalu coba ekspor lagi.' });
      return;
    }
    const allowed = await consumeCommand(`Ekspor AutoCAD .${format.toUpperCase()}`);
    if (!allowed) return;

    const unitScale = cadSettings.unit === 'mm' ? 1000 : 1;
    const baseName = slugifyFilename(cadSettings.projectName || cadSettings.modelId, 'model-cad-hm');

    if (format === 'dxf') {
      const dxf = serializeToDxf(parts, unitScale);
      downloadTextFile(dxf, `${baseName}.dxf`, 'application/dxf;charset=utf-8');
      setNotice({
        type: 'info',
        text: `Berkas AutoCAD ${baseName}.dxf (${cadSettings.unit.toUpperCase()}, ${cadStats.triangleCount} bidang 3DFACE) berhasil diunduh.`,
      });
    } else if (format === 'obj') {
      const obj = serializeToObj(parts, cadSettings.projectName, unitScale);
      downloadTextFile(obj, `${baseName}.obj`, 'text/plain;charset=utf-8');
      setNotice({
        type: 'info',
        text: `Berkas 3D ${baseName}.obj berhasil diunduh untuk AutoCAD, Blender, atau SketchUp.`,
      });
    } else {
      const stl = serializeToStl(parts, baseName, unitScale);
      downloadTextFile(stl, `${baseName}.stl`, 'model/stl;charset=utf-8');
      setNotice({
        type: 'info',
        text: `Berkas cetak 3D ${baseName}.stl berhasil diunduh.`,
      });
    }
  };

  const activeModelMeta =
    CAD_MODEL_CATALOG.find((m) => m.id === cadSettings.modelId) ?? CAD_MODEL_CATALOG[0];

  return (
    <div className="mx-auto max-w-[1320px] space-y-6 p-5 lg:p-8">
      <div className="flex flex-col gap-4 border-b border-white/8 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[#f4f5f7]">Microsoft Office &amp; AutoCAD 3D</h1>
          <p className="mt-1 text-sm text-[#9ba1a6]">
            Ubah hasil kerja Anda menjadi dokumen Word, slide PowerPoint, tabel Excel, atau model 3D standar AutoCAD siap pakai.
          </p>
        </div>

        <div className="flex rounded-md border border-white/10 bg-[#15181c] p-1 self-start sm:self-auto" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'office'}
            onClick={() => {
              setSubTab('office');
              setNotice(null);
            }}
            className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === 'office' ? 'bg-white/14 text-white' : 'text-[#9ba1a6] hover:text-white'
            }`}
          >
            Microsoft Office
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'cad'}
            onClick={() => {
              setSubTab('cad');
              setNotice(null);
            }}
            className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === 'cad' ? 'bg-white/14 text-white' : 'text-[#9ba1a6] hover:text-white'
            }`}
          >
            AutoCAD 3D
          </button>
        </div>
      </div>

      <ToolGuideBar
        title={subTab === 'office' ? 'Konektivitas Microsoft Office' : 'Ruang Kerja AutoCAD 3D'}
        summary={
          subTab === 'office'
            ? 'Ekspor langsung ke .docx, .pptx, dan .xlsx asli'
            : 'Putar, atur skala, lalu unduh .dxf, .obj, atau .stl'
        }
        steps={
          subTab === 'office'
            ? [
                'Pastikan isi video, skripsi/jurnal, atau data analitik sudah sesuai di tab masing-masing.',
                'Pilih format Microsoft Office yang dibutuhkan (Word, PowerPoint, atau Excel).',
                'Buka berkas hasil unduhan langsung di Microsoft Office, WPS Office, atau Google Docs/Slides/Sheets.',
              ]
            : [
                'Pilih model edukasi 3D di bawah atau klik Impor .OBJ untuk meninjau berkas AutoCAD milik Anda.',
                'Atur skala, tinggi, satuan (mm/m), material, dan geser Pisah Komponen untuk melihat struktur dalam.',
                'Unduh dalam format .DXF (AutoCAD 3DFACE), .OBJ, atau .STL sesuai perangkat tujuan.',
              ]
        }
        outputs={
          subTab === 'office'
            ? ['Word (.docx)', 'PowerPoint (.pptx)', 'Excel (.xlsx)']
            : ['AutoCAD (.dxf)', 'Wavefront (.obj)', '3D Print (.stl)', 'Foto PNG']
        }
      />

      {notice && (
        <div
          role="status"
          className={`rounded-md border px-4 py-2.5 text-xs ${
            notice.type === 'error'
              ? 'border-[#e5484d]/40 bg-[#e5484d]/10 text-[#ffb3b6]'
              : 'border-[#30a46c]/35 bg-[#30a46c]/10 text-[#b7f2d2]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {subTab === 'office' ? (
        <div className="grid gap-5 md:grid-cols-3">
          {/* Microsoft Word (.docx) */}
          <article className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#15181c] p-6">
            <div>
              <div className="flex items-center justify-between">
                <FileText className="h-5 w-5 text-[#5b9df9]" aria-hidden="true" />
                <span className="font-mono text-[11px] text-[#9ba1a6]">.DOCX</span>
              </div>
              <h2 className="mt-4 text-base font-semibold text-[#f4f5f7]">Microsoft Word</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9ba1a6]">
                Hasilkan dokumen rapi dengan judul, subjudul, paragraf rata kanan-kiri, tabel produksi, dan daftar pustaka terformat.
              </p>
              <dl className="mt-4 space-y-1.5 border-t border-white/8 pt-3 text-xs text-[#9ba1a6]">
                <div className="flex justify-between gap-2">
                  <dt>Naskah ilmiah</dt>
                  <dd className="text-[#f4f5f7] tabular-nums">{academicDoc.sections.length} bagian</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Storyboard video</dt>
                  <dd className="text-[#f4f5f7] tabular-nums">{project.scenes.length} adegan</dd>
                </div>
              </dl>
            </div>
            <div className="mt-5 space-y-2">
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() =>
                  void runOfficeExport('docx-acad', 'Ekspor Skripsi ke Word (.docx)', () =>
                    exportAcademicDocx(academicDoc),
                  )
                }
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white hover:bg-[#d1343c] disabled:opacity-60"
              >
                {busyKey === 'docx-acad' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                Unduh Skripsi/Jurnal (.docx)
              </button>
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() =>
                  void runOfficeExport('docx-video', 'Ekspor Naskah Video ke Word (.docx)', () =>
                    exportVideoScriptDocx(project),
                  )
                }
                className="flex w-full items-center justify-center gap-2 rounded-md border border-white/12 bg-[#1c2026] px-4 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 disabled:opacity-60"
              >
                {busyKey === 'docx-video' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                Unduh Naskah Video (.docx)
              </button>
            </div>
          </article>

          {/* Microsoft PowerPoint (.pptx) */}
          <article className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#15181c] p-6">
            <div>
              <div className="flex items-center justify-between">
                <Presentation className="h-5 w-5 text-[#f08b55]" aria-hidden="true" />
                <span className="font-mono text-[11px] text-[#9ba1a6]">.PPTX</span>
              </div>
              <h2 className="mt-4 text-base font-semibold text-[#f4f5f7]">Microsoft PowerPoint</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9ba1a6]">
                Susun presentasi otomatis rasio 16:9 untuk keperluan mengajar, materi media, atau sidang skripsi tanpa mendesain dari nol.
              </p>
              <dl className="mt-4 space-y-1.5 border-t border-white/8 pt-3 text-xs text-[#9ba1a6]">
                <div className="flex justify-between gap-2">
                  <dt>Slide storyboard</dt>
                  <dd className="text-[#f4f5f7] tabular-nums">{project.scenes.length + 2} slide</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Slide sidang</dt>
                  <dd className="text-[#f4f5f7] tabular-nums">{academicDoc.sections.length + 2} slide</dd>
                </div>
              </dl>
            </div>
            <div className="mt-5 space-y-2">
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() =>
                  void runOfficeExport('pptx-video', 'Ekspor Presentasi Video (.pptx)', () =>
                    exportVideoPptx(project),
                  )
                }
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white hover:bg-[#d1343c] disabled:opacity-60"
              >
                {busyKey === 'pptx-video' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                Slide Storyboard Video (.pptx)
              </button>
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() =>
                  void runOfficeExport('pptx-acad', 'Ekspor Presentasi Sidang (.pptx)', () =>
                    exportAcademicPptx(academicDoc),
                  )
                }
                className="flex w-full items-center justify-center gap-2 rounded-md border border-white/12 bg-[#1c2026] px-4 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 disabled:opacity-60"
              >
                {busyKey === 'pptx-acad' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                Slide Sidang Skripsi (.pptx)
              </button>
            </div>
          </article>

          {/* Microsoft Excel (.xlsx) */}
          <article className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#15181c] p-6">
            <div>
              <div className="flex items-center justify-between">
                <FileSpreadsheet className="h-5 w-5 text-[#30a46c]" aria-hidden="true" />
                <span className="font-mono text-[11px] text-[#9ba1a6]">.XLSX</span>
              </div>
              <h2 className="mt-4 text-base font-semibold text-[#f4f5f7]">Microsoft Excel</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9ba1a6]">
                Gabungkan seluruh data terstruktur studio ke satu berkas Excel berisi 4 lembar kerja siap diolah lebih lanjut.
              </p>
              <dl className="mt-4 space-y-1.5 border-t border-white/8 pt-3 text-xs text-[#9ba1a6]">
                <div className="flex justify-between gap-2">
                  <dt>Analitik video</dt>
                  <dd className="text-[#f4f5f7] tabular-nums">{analyticsRows.length} baris</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt>Jadwal publikasi</dt>
                  <dd className="text-[#f4f5f7] tabular-nums">{scheduledPosts.length} baris</dd>
                </div>
              </dl>
            </div>
            <div className="mt-5">
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() =>
                  void runOfficeExport('xlsx-all', 'Ekspor Workbook Excel (.xlsx)', () =>
                    exportStudioWorkbookXlsx({
                      project,
                      academicDoc,
                      analyticsRows,
                      scheduledPosts,
                    }),
                  )
                }
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white hover:bg-[#d1343c] disabled:opacity-60"
              >
                {busyKey === 'xlsx-all' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                Unduh Buku Kerja Lengkap (.xlsx)
              </button>
              <p className="mt-2.5 text-[11px] text-[#787f85]">
                Berisi sheet: Analitik Video, Jadwal Publikasi, Storyboard, dan Penelitian Terdahulu.
              </p>
            </div>
          </article>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Interactive 3D Viewport */}
          <CadViewport3D
            settings={cadSettings}
            onChange={updateCad}
            onPartsReady={handlePartsReady}
          />

          {/* Model Catalog & Parametric Export Deck (Below Viewport — Zero Occlusion) */}
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
            <section className="space-y-3 rounded-lg border border-white/10 bg-[#15181c] p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#f4f5f7]">Pustaka Model Edukasi 3D</h2>
                <span className="font-mono text-[11px] text-[#9ba1a6] tabular-nums">
                  {cadStats.partCount} komponen · {cadStats.triangleCount} bidang
                </span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {CAD_MODEL_CATALOG.map((model) => {
                  const active = cadSettings.modelId === model.id;
                  return (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => updateCad({ modelId: model.id, projectName: model.name })}
                      className={`rounded-md border p-3 text-left transition-colors ${
                        active
                          ? 'border-[#e5484d] bg-[#e5484d]/10 text-white'
                          : 'border-white/8 bg-[#101318] text-[#d4d8dd] hover:border-white/20'
                      }`}
                    >
                      <p className="text-[11px] text-[#9ba1a6]">{model.category}</p>
                      <p className="mt-0.5 text-xs font-semibold text-[#f4f5f7]">{model.name}</p>
                      <p className="mt-1 font-mono text-[11px] text-[#787f85] tabular-nums">
                        {model.defaultDimLabel}
                      </p>
                    </button>
                  );
                })}
              </div>
              <div className="border-t border-white/8 pt-3 text-xs leading-relaxed text-[#9ba1a6]">
                <p className="text-[#f4f5f7]">{activeModelMeta.description}</p>
                <p className="mt-1">{activeModelMeta.eduNote}</p>
              </div>
            </section>

            <section className="space-y-4 rounded-lg border border-white/10 bg-[#15181c] p-5">
              <div className="flex items-center gap-2">
                <Box className="h-4 w-4 text-[#e5484d]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#f4f5f7]">Parameter &amp; Ekspor AutoCAD</h2>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label htmlFor="cad-project-name" className="block text-[#9ba1a6]">Nama Berkas Proyek</label>
                  <input
                    id="cad-project-name"
                    type="text"
                    value={cadSettings.projectName}
                    onChange={(e) => updateCad({ projectName: e.target.value })}
                    className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cad-scale" className="flex justify-between text-[#9ba1a6]">
                      <span>Skala</span>
                      <span className="font-mono text-[#f4f5f7] tabular-nums">{cadSettings.scalePct}%</span>
                    </label>
                    <input
                      id="cad-scale"
                      type="range"
                      min={50}
                      max={200}
                      value={cadSettings.scalePct}
                      onChange={(e) => updateCad({ scalePct: Number(e.target.value) })}
                      className="mt-1.5 w-full accent-[#e5484d]"
                    />
                  </div>
                  <div>
                    <label htmlFor="cad-height" className="flex justify-between text-[#9ba1a6]">
                      <span>Tinggi (Y/Z)</span>
                      <span className="font-mono text-[#f4f5f7] tabular-nums">{cadSettings.heightPct}%</span>
                    </label>
                    <input
                      id="cad-height"
                      type="range"
                      min={50}
                      max={180}
                      value={cadSettings.heightPct}
                      onChange={(e) => updateCad({ heightPct: Number(e.target.value) })}
                      className="mt-1.5 w-full accent-[#e5484d]"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-[#9ba1a6]">Satuan Ekspor</span>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    {(['mm', 'm'] as const).map((unit) => (
                      <button
                        key={unit}
                        type="button"
                        onClick={() => updateCad({ unit })}
                        className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                          cadSettings.unit === unit
                            ? 'border-[#e5484d] bg-[#e5484d]/15 text-white'
                            : 'border-white/10 bg-[#0e1013] text-[#9ba1a6] hover:text-white'
                        }`}
                      >
                        {unit === 'mm' ? 'Milimeter (mm)' : 'Meter (m)'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2 border-t border-white/8 pt-4">
                <button
                  type="button"
                  onClick={() => void handleExportCad('dxf')}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white hover:bg-[#d1343c]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Unduh AutoCAD (.DXF)
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleExportCad('obj')}
                    className="flex items-center justify-center gap-1.5 rounded-md border border-white/12 bg-[#1c2026] px-3 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-white/10"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Unduh .OBJ
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleExportCad('stl')}
                    className="flex items-center justify-center gap-1.5 rounded-md border border-white/12 bg-[#1c2026] px-3 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-white/10"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Unduh .STL
                  </button>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
