export type WorkspaceTab =
  | 'home'
  | 'i2v'
  | 'video'
  | 'music'
  | 'trends'
  | 'content'
  | 'analytics'
  | 'academic'
  | 'books'
  | 'learning'
  | 'journals'
  | 'games'
  | 'tv'
  | 'daily'
  | 'integrations'
  | 'ai-hub'
  | 'payment';

export type CadModelId =
  | 'campus-pavilion'
  | 'studio-camera-rig'
  | 'gear-mechanism'
  | 'solar-lamp'
  | 'bridge-truss';

export type CadMaterialPreset = 'aluminum' | 'concrete' | 'slate' | 'copper';

export interface CadProjectSettings {
  modelId: CadModelId;
  projectName: string;
  materialPreset: CadMaterialPreset;
  scalePct: number;
  heightPct: number;
  explodedPct: number;
  wireframe: boolean;
  showGrid: boolean;
  unit: 'mm' | 'm';
}

export type AspectRatio = '9:16' | '16:9' | '1:1';
export type VideoResolution = '720p' | '1080p';
export type SocialPlatform = 'TikTok' | 'Instagram Reels' | 'YouTube Shorts' | 'X' | 'Facebook';
export type CameraMotion =
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'drift-diagonal'
  | 'orbit-gentle'
  | 'handheld-natural'
  | 'ken-burns'
  | 'static';
export type SceneTransition = 'fade' | 'dissolve' | 'slide' | 'wipe' | 'zoom' | 'cut';
export type MotionIntensity = 'subtle' | 'natural' | 'dynamic';
export type MusicMood = 'none' | 'epic' | 'lofi' | 'upbeat' | 'warm' | 'minimal' | 'tech' | 'custom';
export type BackdropKey = 'jakarta' | 'anime' | 'isometric' | 'documentary' | 'noir' | 'editorial';
export type OverlayCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
export type SubtitleStyle = 'classic' | 'dynamic' | 'editorial';

export interface AnimationStylePreset {
  id: string;
  name: string;
  shortDesc: string;
  motionEffectLabel: string;
  backdropKey: BackdropKey;
  imageUrl?: string;
  gradient: string;
  canvasFilter: string;
  tintColor: string;
  vignetteStrength: number;
  grainStrength: number;
}

export interface VideoScene {
  id: string;
  label: string;
  narration: string;
  visualPrompt: string;
  durationSec: number;
  cameraMotion: CameraMotion;
  transition: SceneTransition;
  backdropKey: BackdropKey;
}

export interface SubtitleCue {
  id: string;
  sceneId: string;
  startSec: number;
  endSec: number;
  text: string;
}

export interface BrandingConfig {
  watermarkEnabled: boolean;
  watermarkText: string;
  watermarkOpacity: number;
  watermarkCorner: OverlayCorner;
  logoEnabled: boolean;
  logoDataUrl: string | null;
  logoSizePct: number;
  logoOpacity: number;
  logoCorner: OverlayCorner;
}

export interface SubtitleConfig {
  enabled: boolean;
  style: SubtitleStyle;
  fontSize: number;
}

export interface MusicTrack {
  id: MusicMood;
  name: string;
  bpm: number;
  moodLabel: string;
  durationLabel: string;
}

export interface VideoProject {
  id: string;
  title: string;
  prompt: string;
  platform: SocialPlatform;
  aspectRatio: AspectRatio;
  resolution: VideoResolution;
  styleId: string;
  motionIntensity?: MotionIntensity;
  musicMood: MusicMood;
  musicVolume: number;
  customAudioName: string | null;
  scenes: VideoScene[];
  subtitles: SubtitleCue[];
  subtitleConfig: SubtitleConfig;
  branding: BrandingConfig;
  caption: string;
  hashtags: string[];
  updatedAt: string;
}

export interface TrendingTopic {
  id: string;
  title: string;
  platform: 'TikTok' | 'Instagram Reels' | 'YouTube Shorts';
  category: string;
  summary: string;
  hookIdea: string;
  format: string;
  bestTime: string;
  growthLabel: string;
  hashtags: string[];
  videoPrompt: string;
}

export interface GroundedSource {
  title: string;
  url: string;
}

export interface CopyDraft {
  headline: string;
  hooks: string[];
  body: string;
  cta: string;
  hashtags: string[];
}

export interface VisualPosterConfig {
  kicker: string;
  headline: string;
  subheadline: string;
  footerNote: string;
  aspectRatio: AspectRatio;
  bgColor: string;
  accentColor: string;
  textColor: string;
  backdropKey: BackdropKey | 'none';
  layout: 'bottom-editorial' | 'center-minimal' | 'split-frame';
  showLogo: boolean;
}

export interface AnalyticsVideoRow {
  id: string;
  title: string;
  platform: SocialPlatform;
  publishedDate: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  avgWatchSec: number;
  status: 'Terpublikasi' | 'Naik' | 'Stabil';
}

export interface ScheduledPost {
  id: string;
  title: string;
  platform: SocialPlatform;
  date: string;
  time: string;
  caption: string;
  reminderEnabled: boolean;
  status: 'Terjadwal' | 'Draf' | 'Terpublikasi';
}

export interface SmartNotification {
  id: string;
  title: string;
  detail: string;
  timeLabel: string;
  platform: SocialPlatform;
  read: boolean;
}

export type AcademicMode = 'skripsi' | 'jurnal';
export type CitationStyle = 'APA 7' | 'IEEE' | 'Chicago';

export interface AcademicCitation {
  id: string;
  authors: string;
  year: number;
  title: string;
  journal: string;
  url?: string;
}

export interface LiteratureEntry extends AcademicCitation {
  method: string;
  finding: string;
  relevance: string;
}

export interface AcademicSection {
  id: string;
  code: string;
  title: string;
  guidance: string;
  content: string;
}

export interface AcademicDocument {
  id: string;
  mode: AcademicMode;
  title: string;
  field: string;
  author: string;
  institution: string;
  problemStatement: string;
  citationStyle: CitationStyle;
  language: 'id' | 'en';
  sections: AcademicSection[];
  citations: AcademicCitation[];
  literature: LiteratureEntry[];
  updatedAt: string;
}

export type BookGenre =
  | 'Buku Pelajaran / Modul'
  | 'Non-Fiksi & Referensi'
  | 'Panduan Praktis & SOP'
  | 'Fiksi / Novel Edukasi'
  | 'Buku Anak & Cerita';

export interface BookChapter {
  id: string;
  number: number;
  title: string;
  summary: string;
  content: string;
  keyTakeaways: string[];
  reflectionPrompt: string;
}

export interface BookProject {
  id: string;
  title: string;
  subtitle: string;
  author: string;
  publisher: string;
  genre: BookGenre;
  audience: string;
  language: 'id' | 'en';
  synopsis: string;
  chapters: BookChapter[];
  updatedAt: string;
}

export interface StudyNote {
  id: string;
  question: string;
  mode: 'tanya' | 'rangkum' | 'kuis' | 'panduan';
  answer: string;
  sources: GroundedSource[];
  createdAt: string;
}

export interface StudyFlashcard {
  id: string;
  subject: string;
  front: string;
  back: string;
  mastered: boolean;
}

export interface ActivityPlanStep {
  phase: string;
  action: string;
  duration: string;
  output: string;
}

export interface ActivityPlan {
  id: string;
  goal: string;
  timeframe: string;
  title: string;
  strategy: string;
  steps: ActivityPlanStep[];
  completedIndices: number[];
  createdAt: string;
}

