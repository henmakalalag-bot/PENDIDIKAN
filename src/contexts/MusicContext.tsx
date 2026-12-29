import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  AmbientMusicEngine,
  getMoodPreset,
  MUSIC_MOOD_PRESETS,
  type MusicalKey,
  type MusicMoodId,
} from '../utils/musicEngine';

interface MusicContextValue {
  isPlaying: boolean;
  mood: MusicMoodId;
  bpm: number;
  rootKey: MusicalKey;
  volume: number;
  togglePlay: () => void;
  startMusic: () => void;
  pauseMusic: () => void;
  setMood: (mood: MusicMoodId) => void;
  setBpm: (bpm: number) => void;
  setRootKey: (key: MusicalKey) => void;
  setVolume: (vol: number) => void;
  nextMood: () => void;
  prevMood: () => void;
}

const MusicContext = createContext<MusicContextValue | null>(null);

const PREFS_KEY = 'hm_music_prefs_v1';

interface MusicPrefs {
  mood: MusicMoodId;
  bpm: number;
  rootKey: MusicalKey;
  volume: number;
}

function loadPrefs(): MusicPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MusicPrefs>;
      const mood = MUSIC_MOOD_PRESETS.some((m) => m.id === parsed.mood)
        ? (parsed.mood as MusicMoodId)
        : 'santai-edukasi';
      const preset = getMoodPreset(mood);
      return {
        mood,
        bpm: typeof parsed.bpm === 'number' ? Math.max(60, Math.min(160, parsed.bpm)) : preset.defaultBpm,
        rootKey: parsed.rootKey && ['C', 'F', 'G', 'Am', 'Dm'].includes(parsed.rootKey)
          ? parsed.rootKey
          : preset.defaultKey,
        volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : 0.55,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    mood: 'santai-edukasi',
    bpm: 88,
    rootKey: 'C',
    volume: 0.55,
  };
}

export const MusicProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = loadPrefs();
  const engineRef = useRef<AmbientMusicEngine | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [mood, setMoodState] = useState<MusicMoodId>(initial.mood);
  const [bpm, setBpmState] = useState<number>(initial.bpm);
  const [rootKey, setRootKeyState] = useState<MusicalKey>(initial.rootKey);
  const [volume, setVolumeState] = useState<number>(initial.volume);

  const getEngine = () => {
    if (!engineRef.current) {
      engineRef.current = new AmbientMusicEngine();
    }
    return engineRef.current;
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ mood, bpm, rootKey, volume }),
      );
    } catch {
      // ignore storage errors
    }
  }, [mood, bpm, rootKey, volume]);

  const startMusic = useCallback(() => {
    getEngine().start({ mood, bpm, rootKey, volume });
    setIsPlaying(true);
  }, [mood, bpm, rootKey, volume]);

  const pauseMusic = useCallback(() => {
    getEngine().stop();
    setIsPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      pauseMusic();
    } else {
      startMusic();
    }
  }, [isPlaying, pauseMusic, startMusic]);

  const setMood = useCallback((next: MusicMoodId) => {
    const preset = getMoodPreset(next);
    setMoodState(next);
    setBpmState(preset.defaultBpm);
    setRootKeyState(preset.defaultKey);
    getEngine().update({ mood: next, bpm: preset.defaultBpm, rootKey: preset.defaultKey });
  }, []);

  const setBpm = useCallback((next: number) => {
    const clamped = Math.max(60, Math.min(160, Math.round(next)));
    setBpmState(clamped);
    getEngine().update({ bpm: clamped });
  }, []);

  const setRootKey = useCallback((next: MusicalKey) => {
    setRootKeyState(next);
    getEngine().update({ rootKey: next });
  }, []);

  const setVolume = useCallback((next: number) => {
    const clamped = Math.max(0, Math.min(1, next));
    setVolumeState(clamped);
    getEngine().update({ volume: clamped });
  }, []);

  const nextMood = useCallback(() => {
    const idx = MUSIC_MOOD_PRESETS.findIndex((m) => m.id === mood);
    const next = MUSIC_MOOD_PRESETS[(idx + 1) % MUSIC_MOOD_PRESETS.length];
    setMood(next.id);
  }, [mood, setMood]);

  const prevMood = useCallback(() => {
    const idx = MUSIC_MOOD_PRESETS.findIndex((m) => m.id === mood);
    const prev = MUSIC_MOOD_PRESETS[(idx - 1 + MUSIC_MOOD_PRESETS.length) % MUSIC_MOOD_PRESETS.length];
    setMood(prev.id);
  }, [mood, setMood]);

  // Media Session API for phone, tablet, laptop, TV lock-screen & hardware media keys
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const preset = getMoodPreset(mood);
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: preset.name,
        artist: 'HM Creatife Studio',
        album: 'Musik Kreatif & Kependidikan',
      });
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', startMusic);
      navigator.mediaSession.setActionHandler('pause', pauseMusic);
      navigator.mediaSession.setActionHandler('nexttrack', nextMood);
      navigator.mediaSession.setActionHandler('previoustrack', prevMood);
    } catch {
      // ignore on browsers with partial Media Session support
    }
  }, [mood, isPlaying, startMusic, pauseMusic, nextMood, prevMood]);

  useEffect(() => {
    return () => {
      engineRef.current?.stop();
    };
  }, []);

  return (
    <MusicContext.Provider
      value={{
        isPlaying,
        mood,
        bpm,
        rootKey,
        volume,
        togglePlay,
        startMusic,
        pauseMusic,
        setMood,
        setBpm,
        setRootKey,
        setVolume,
        nextMood,
        prevMood,
      }}
    >
      {children}
    </MusicContext.Provider>
  );
};

export function useMusic(): MusicContextValue {
  const ctx = useContext(MusicContext);
  if (!ctx) {
    throw new Error('useMusic must be used inside MusicProvider');
  }
  return ctx;
}
