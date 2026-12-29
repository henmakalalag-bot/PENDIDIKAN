import type {
  AcademicDocument,
  AnalyticsVideoRow,
  CadProjectSettings,
  ScheduledPost,
  TrendingTopic,
  VideoProject,
  VisualPosterConfig,
} from '../types/studio';

export interface StudioBackupBundle {
  app: 'HM Creatife Studio';
  schemaVersion: 1;
  exportedAt: string;
  project: VideoProject;
  posterConfig: VisualPosterConfig;
  academicDoc: AcademicDocument;
  analyticsRows: AnalyticsVideoRow[];
  scheduledPosts: ScheduledPost[];
  topics: TrendingTopic[];
  cadSettings?: CadProjectSettings;
}

export function createBackupBundle(payload: Omit<StudioBackupBundle, 'app' | 'schemaVersion' | 'exportedAt'>): StudioBackupBundle {
  return {
    app: 'HM Creatife Studio',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    ...payload,
  };
}

export function parseBackupBundle(raw: string): { ok: true; data: StudioBackupBundle } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as Partial<StudioBackupBundle>;
    if (!parsed || typeof parsed !== 'object' || parsed.app !== 'HM Creatife Studio') {
      return { ok: false, error: 'Berkas bukan cadangan resmi HM Creatife Studio.' };
    }
    if (!parsed.project || !parsed.academicDoc || !parsed.posterConfig) {
      return { ok: false, error: 'Struktur berkas cadangan tidak lengkap.' };
    }
    return { ok: true, data: parsed as StudioBackupBundle };
  } catch {
    return { ok: false, error: 'Berkas JSON tidak valid atau rusak.' };
  }
}

export function formatSavedClock(iso: string | null): string {
  if (!iso) return 'Siap menyimpan';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Tersimpan';
  return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
