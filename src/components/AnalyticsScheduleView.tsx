import React, { useEffect, useMemo, useState } from 'react';
import { Bell, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ANALYTICS_SERIES } from '../data/seedData';
import type { AnalyticsVideoRow, ScheduledPost, SocialPlatform } from '../types/studio';
import { formatCompactNumber, getOptimalSlots, validateScheduleInput } from '../utils/studioLogic';
import { ToolGuideBar } from './ToolGuideBar';

interface AnalyticsScheduleViewProps {
  analyticsRows: AnalyticsVideoRow[];
  setAnalyticsRows: React.Dispatch<React.SetStateAction<AnalyticsVideoRow[]>>;
  scheduledPosts: ScheduledPost[];
  setScheduledPosts: React.Dispatch<React.SetStateAction<ScheduledPost[]>>;
  initialSubTab?: 'analytics' | 'schedule';
  draftSchedule?: { title: string; platform: SocialPlatform; caption: string } | null;
  onClearDraftSchedule?: () => void;
}

const PLATFORMS: SocialPlatform[] = ['TikTok', 'Instagram Reels', 'YouTube Shorts', 'X', 'Facebook'];

export const AnalyticsScheduleView: React.FC<AnalyticsScheduleViewProps> = ({
  analyticsRows,
  setAnalyticsRows,
  scheduledPosts,
  setScheduledPosts,
  initialSubTab = 'analytics',
  draftSchedule,
  onClearDraftSchedule,
}) => {
  const [subTab, setSubTab] = useState<'analytics' | 'schedule'>(initialSubTab);
  const [range, setRange] = useState<'7h' | '30h' | '90h'>('7h');
  const [platformFilter, setPlatformFilter] = useState<string>('Semua');

  // Schedule form state
  const [schTitle, setSchTitle] = useState('');
  const [schPlatform, setSchPlatform] = useState<SocialPlatform>('TikTok');
  const [schDate, setSchDate] = useState('2026-12-29');
  const [schTime, setSchTime] = useState('19:30');
  const [schCaption, setSchCaption] = useState('');
  const [schReminder, setSchReminder] = useState(true);
  const [schError, setSchError] = useState<string | null>(null);
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  );

  // Quick metric log form
  const [showLogMetric, setShowLogMetric] = useState(false);
  const [logTitle, setLogTitle] = useState('');
  const [logPlatform, setLogPlatform] = useState<SocialPlatform>('TikTok');
  const [logViews, setLogViews] = useState('');
  const [logLikes, setLogLikes] = useState('');

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (draftSchedule) {
      setSubTab('schedule');
      setSchTitle(draftSchedule.title);
      setSchPlatform(draftSchedule.platform);
      setSchCaption(draftSchedule.caption);
      const best = getOptimalSlots(draftSchedule.platform)[1] ?? getOptimalSlots(draftSchedule.platform)[0];
      if (best) setSchTime(best.time);
      setSchError(null);
      onClearDraftSchedule?.();
    }
  }, [draftSchedule, onClearDraftSchedule]);

  const filteredRows = useMemo(
    () =>
      platformFilter === 'Semua'
        ? analyticsRows
        : analyticsRows.filter((r) => r.platform === platformFilter),
    [analyticsRows, platformFilter],
  );

  const kpis = useMemo(() => {
    const totalViews = filteredRows.reduce((s, r) => s + r.views, 0);
    const totalEng = filteredRows.reduce((s, r) => s + r.likes + r.comments + r.shares, 0);
    const engRate = totalViews > 0 ? (totalEng / totalViews) * 100 : 0;
    const avgWatch =
      filteredRows.length > 0
        ? filteredRows.reduce((s, r) => s + r.avgWatchSec, 0) / filteredRows.length
        : 0;
    return {
      totalViews,
      engRate,
      avgWatch,
      count: filteredRows.length,
    };
  }, [filteredRows]);

  const chartData = ANALYTICS_SERIES[range];
  const optimalSlots = useMemo(() => getOptimalSlots(schPlatform), [schPlatform]);

  const handleAddSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateScheduleInput({ title: schTitle, date: schDate, time: schTime });
    if (err) {
      setSchError(err);
      return;
    }
    const newItem: ScheduledPost = {
      id: `sch-${Date.now()}`,
      title: schTitle.trim(),
      platform: schPlatform,
      date: schDate,
      time: schTime,
      caption: schCaption.trim(),
      reminderEnabled: schReminder,
      status: 'Terjadwal',
    };
    setScheduledPosts((prev) => [newItem, ...prev]);
    setSchTitle('');
    setSchCaption('');
    setSchError(null);
  };

  const handleCycleStatus = (id: string) => {
    setScheduledPosts((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next: ScheduledPost['status'] =
          item.status === 'Draf' ? 'Terjadwal' : item.status === 'Terjadwal' ? 'Terpublikasi' : 'Draf';
        return { ...item, status: next };
      }),
    );
  };

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
    } catch {
      setNotifPermission('denied');
    }
  };

  const handleAddMetricRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logTitle.trim()) return;
    const views = Math.max(0, Number(logViews) || 0);
    const likes = Math.max(0, Number(logLikes) || 0);
    const row: AnalyticsVideoRow = {
      id: `av-${Date.now()}`,
      title: logTitle.trim(),
      platform: logPlatform,
      publishedDate: new Date().toISOString().slice(0, 10),
      views,
      likes,
      comments: Math.round(likes * 0.05),
      shares: Math.round(likes * 0.12),
      avgWatchSec: 20.0,
      status: 'Terpublikasi',
    };
    setAnalyticsRows((prev) => [row, ...prev]);
    setLogTitle('');
    setLogViews('');
    setLogLikes('');
    setShowLogMetric(false);
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 p-5 lg:p-8">
      <div className="flex flex-col gap-4 border-b border-white/8 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[#f4f5f7]">Analitik &amp; Penjadwalan</h1>
          <p className="mt-1 text-sm text-[#9ba1a6]">
            Pantau performa video yang dipublikasikan dan atur jadwal unggah pada jam interaksi optimal.
          </p>
        </div>

        <div className="flex rounded-md border border-white/10 bg-[#15181c] p-1 self-start sm:self-auto" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'analytics'}
            onClick={() => setSubTab('analytics')}
            className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === 'analytics' ? 'bg-white/14 text-white' : 'text-[#9ba1a6] hover:text-white'
            }`}
          >
            Analitik Performa
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'schedule'}
            onClick={() => setSubTab('schedule')}
            className={`rounded px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              subTab === 'schedule' ? 'bg-white/14 text-white' : 'text-[#9ba1a6] hover:text-white'
            }`}
          >
            Penjadwalan ({scheduledPosts.length})
          </button>
        </div>
      </div>

      <ToolGuideBar
        title="Analitik & Penjadwalan"
        summary="Catat perkembangan tayangan dan jadwalkan waktu unggah terbaik"
        steps={[
          'Gunakan tab Analitik Performa untuk memantau grafik tayangan, rasio interaksi, dan rata-rata durasi tonton.',
          'Beralih ke tab Penjadwalan untuk menyusun rencana unggah di jam optimal setiap platform.',
          'Seluruh data di sini juga bisa diekspor langsung menjadi file Microsoft Excel (.xlsx) di menu Office & CAD 3D.',
        ]}
        outputs={['Laporan Tabel Excel (.xlsx)', 'Pengingat Jadwal']}
      />

      {subTab === 'analytics' ? (
        <div className="space-y-6">
          {/* 4-column KPI strip */}
          <div className="grid grid-cols-2 divide-y divide-white/8 rounded-lg border border-white/8 bg-[#15181c] md:grid-cols-4 md:divide-x md:divide-y-0">
            <div className="p-5">
              <p className="text-xs text-[#9ba1a6]">Total Tayangan</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#f4f5f7] tabular-nums">
                {formatCompactNumber(kpis.totalViews)}
              </p>
              <p className="mt-1 text-xs text-[#30a46c] tabular-nums">+18,4% dibanding periode lalu</p>
            </div>
            <div className="p-5">
              <p className="text-xs text-[#9ba1a6]">Tingkat Interaksi</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#f4f5f7] tabular-nums">
                {kpis.engRate.toFixed(1)}%
              </p>
              <p className="mt-1 text-xs text-[#9ba1a6]">Suka, komentar &amp; bagikan</p>
            </div>
            <div className="p-5">
              <p className="text-xs text-[#9ba1a6]">Rata-rata Tonton</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#f4f5f7] tabular-nums">
                {kpis.avgWatch.toFixed(1)}d
              </p>
              <p className="mt-1 text-xs text-[#9ba1a6]">Per sesi penayangan</p>
            </div>
            <div className="p-5">
              <p className="text-xs text-[#9ba1a6]">Video Tercatat</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#f4f5f7] tabular-nums">
                {kpis.count}
              </p>
              <p className="mt-1 text-xs text-[#9ba1a6]">
                {platformFilter === 'Semua' ? 'Semua platform' : platformFilter}
              </p>
            </div>
          </div>

          {/* Trend Chart */}
          <section className="rounded-lg border border-white/8 bg-[#15181c] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#f4f5f7]">Tren Tayangan</h2>
                <p className="text-xs text-[#9ba1a6]">Ringkasan jangkauan akun berdasarkan rentang waktu</p>
              </div>
              <div className="flex rounded-md border border-white/10 bg-[#0e1013] p-0.5" role="group" aria-label="Rentang waktu grafik">
                {(['7h', '30h', '90h'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRange(r)}
                    className={`rounded px-2.5 py-1 text-xs font-medium tabular-nums ${
                      range === r ? 'bg-white/14 text-white' : 'text-[#9ba1a6] hover:text-white'
                    }`}
                  >
                    {r === '7h' ? '7 hari' : r === '30h' ? '30 hari' : '90 hari'}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="viewsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#e5484d" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#e5484d" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="label" stroke="#787f85" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis
                    stroke="#787f85"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => formatCompactNumber(Number(v))}
                    width={56}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1c2026',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '6px',
                      fontSize: '12px',
                      color: '#f4f5f7',
                    }}
                    formatter={(value: unknown) => [Number(value).toLocaleString('id-ID'), 'Tayangan']}
                  />
                  <Area
                    type="monotone"
                    dataKey="tayangan"
                    stroke="#e5484d"
                    strokeWidth={2}
                    fill="url(#viewsGrad)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Video Performance Table */}
          <section className="rounded-lg border border-white/8 bg-[#15181c]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 px-5 py-4">
              <h2 className="text-sm font-semibold text-[#f4f5f7]">Performa per Video</h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter platform tabel"
                  value={platformFilter}
                  onChange={(e) => setPlatformFilter(e.target.value)}
                  className="rounded-md border border-white/10 bg-[#0e1013] px-2.5 py-1.5 text-xs text-[#f4f5f7]"
                >
                  <option value="Semua">Semua Platform</option>
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowLogMetric((s) => !s)}
                  className="flex items-center gap-1 rounded-md border border-white/12 bg-[#1c2026] px-3 py-1.5 text-xs font-medium text-[#f4f5f7] hover:bg-white/10"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Catat Video
                </button>
              </div>
            </div>

            {showLogMetric && (
              <form
                onSubmit={handleAddMetricRow}
                className="grid gap-3 border-b border-white/8 bg-[#121418] px-5 py-4 sm:grid-cols-2 lg:grid-cols-[1fr_160px_110px_110px_auto]"
              >
                <input
                  type="text"
                  required
                  aria-label="Judul video baru"
                  placeholder="Judul video yang diunggah"
                  value={logTitle}
                  onChange={(e) => setLogTitle(e.target.value)}
                  className="rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
                />
                <select
                  aria-label="Platform video baru"
                  value={logPlatform}
                  onChange={(e) => setLogPlatform(e.target.value as SocialPlatform)}
                  className="rounded-md border border-white/10 bg-[#0e1013] px-2.5 py-2 text-xs text-[#f4f5f7]"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0}
                  aria-label="Jumlah tayangan"
                  placeholder="Tayangan"
                  value={logViews}
                  onChange={(e) => setLogViews(e.target.value)}
                  className="rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7] tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  aria-label="Jumlah suka"
                  placeholder="Suka"
                  value={logLikes}
                  onChange={(e) => setLogLikes(e.target.value)}
                  className="rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7] tabular-nums"
                />
                <button
                  type="submit"
                  className="rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white hover:bg-[#d1343c]"
                >
                  Simpan
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/8 text-[#9ba1a6]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Judul Video</th>
                    <th className="px-4 py-3 font-medium">Platform</th>
                    <th className="px-4 py-3 font-medium">Tanggal</th>
                    <th className="px-4 py-3 text-right font-medium">Tayangan</th>
                    <th className="px-4 py-3 text-right font-medium">Suka</th>
                    <th className="px-4 py-3 text-right font-medium">Bagikan</th>
                    <th className="px-4 py-3 text-right font-medium">Rata-rata</th>
                    <th className="px-5 py-3 text-right font-medium">Tren</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {filteredRows.map((row) => (
                    <tr key={row.id} className="transition-colors hover:bg-white/[0.02]">
                      <td className="px-5 py-3 font-medium text-[#f4f5f7]">{row.title}</td>
                      <td className="px-4 py-3 text-[#9ba1a6] whitespace-nowrap">{row.platform}</td>
                      <td className="px-4 py-3 font-mono text-[#9ba1a6] tabular-nums whitespace-nowrap">{row.publishedDate}</td>
                      <td className="px-4 py-3 text-right font-mono text-[#f4f5f7] tabular-nums">
                        {row.views.toLocaleString('id-ID')}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[#9ba1a6] tabular-nums">
                        {row.likes.toLocaleString('id-ID')}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[#9ba1a6] tabular-nums">
                        {row.shares.toLocaleString('id-ID')}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[#9ba1a6] tabular-nums">
                        {row.avgWatchSec.toFixed(1)}d
                      </td>
                      <td
                        className={`px-5 py-3 text-right font-medium whitespace-nowrap ${
                          row.status === 'Naik'
                            ? 'text-[#30a46c]'
                            : row.status === 'Stabil'
                              ? 'text-[#f5a623]'
                              : 'text-[#9ba1a6]'
                        }`}
                      >
                        {row.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
          {/* Add Schedule Form */}
          <form onSubmit={handleAddSchedule} className="space-y-4 rounded-lg border border-white/8 bg-[#15181c] p-5 self-start">
            <h2 className="text-sm font-semibold text-[#f4f5f7]">Tambah Jadwal Unggah</h2>

            <div>
              <label htmlFor="sch-title" className="block text-xs text-[#9ba1a6]">Judul Konten</label>
              <input
                id="sch-title"
                type="text"
                value={schTitle}
                onChange={(e) => {
                  setSchTitle(e.target.value);
                  if (schError) setSchError(null);
                }}
                placeholder="Contoh: Tips Lighting Kamar 30 Detik"
                className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
              />
            </div>

            <div>
              <label htmlFor="sch-platform" className="block text-xs text-[#9ba1a6]">Platform</label>
              <select
                id="sch-platform"
                value={schPlatform}
                onChange={(e) => setSchPlatform(e.target.value as SocialPlatform)}
                className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sch-date" className="block text-xs text-[#9ba1a6]">Tanggal</label>
                <input
                  id="sch-date"
                  type="date"
                  value={schDate}
                  onChange={(e) => setSchDate(e.target.value)}
                  className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7] tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="sch-time" className="block text-xs text-[#9ba1a6]">Jam (WIB)</label>
                <input
                  id="sch-time"
                  type="time"
                  value={schTime}
                  onChange={(e) => setSchTime(e.target.value)}
                  className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7] tabular-nums"
                />
              </div>
            </div>

            {/* Smart Optimal Upload Slots */}
            <div>
              <p className="text-xs text-[#9ba1a6]">Rekomendasi jam optimal ({schPlatform})</p>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {optimalSlots.map((slot) => (
                  <button
                    key={slot.time}
                    type="button"
                    onClick={() => setSchTime(slot.time)}
                    title={slot.reason}
                    className={`rounded-md border px-2 py-1.5 text-center font-mono text-[11px] tabular-nums transition-colors ${
                      schTime === slot.time
                        ? 'border-[#e5484d] bg-[#e5484d]/12 text-white'
                        : 'border-white/10 bg-[#0e1013] text-[#9ba1a6] hover:text-white'
                    }`}
                  >
                    {slot.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="sch-caption" className="block text-xs text-[#9ba1a6]">Catatan / Caption</label>
              <textarea
                id="sch-caption"
                rows={3}
                value={schCaption}
                onChange={(e) => setSchCaption(e.target.value)}
                placeholder="Caption atau daftar hashtag singkat..."
                className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#f4f5f7]">
              <input
                type="checkbox"
                checked={schReminder}
                onChange={(e) => setSchReminder(e.target.checked)}
                className="h-4 w-4 accent-[#e5484d]"
              />
              Aktifkan pengingat pintar 15 menit sebelum unggah
            </label>

            {schError && (
              <p role="alert" className="text-xs text-[#ff8a8e]">
                {schError}
              </p>
            )}

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#e5484d] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#d1343c]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Simpan ke Antrean
            </button>
          </form>

          {/* Schedule Queue */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/8 bg-[#15181c] px-5 py-3.5">
              <div className="flex items-center gap-2.5 text-xs">
                <Bell className="h-4 w-4 text-[#e5484d]" aria-hidden="true" />
                <div>
                  <p className="font-medium text-[#f4f5f7]">Notifikasi Pintar Peramban</p>
                  <p className="text-[#9ba1a6]">
                    {notifPermission === 'granted'
                      ? 'Aktif — pengingat jendela unggah optimal diizinkan.'
                      : notifPermission === 'denied'
                        ? 'Diblokir oleh peramban. Pengingat tetap tampil di panel lonceng.'
                        : 'Izinkan notifikasi agar tidak melewatkan jam unggah terbaik.'}
                  </p>
                </div>
              </div>
              {notifPermission === 'default' && (
                <button
                  type="button"
                  onClick={() => void handleRequestNotifications()}
                  className="rounded-md border border-white/12 bg-[#1c2026] px-3 py-1.5 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 whitespace-nowrap"
                >
                  Aktifkan Pengingat
                </button>
              )}
            </div>

            {scheduledPosts.length === 0 ? (
              <div className="rounded-lg border border-white/8 bg-[#15181c] p-10 text-center">
                <p className="text-sm font-medium text-[#f4f5f7]">Antrean jadwal masih kosong</p>
                <p className="mt-1 text-xs text-[#9ba1a6]">
                  Tambahkan jadwal unggah pertama Anda di formulir sebelah kiri.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/8 rounded-lg border border-white/8 bg-[#15181c]" data-testid="schedule-queue">
                {scheduledPosts.map((post) => (
                  <div key={post.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#9ba1a6]">
                        <span className="font-medium text-[#f4f5f7]">{post.platform}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{post.date} · {post.time} WIB</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            post.status === 'Terpublikasi'
                              ? 'text-[#30a46c]'
                              : post.status === 'Terjadwal'
                                ? 'text-[#f5a623]'
                                : 'text-[#9ba1a6]'
                          }
                        >
                          {post.status}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-[#f4f5f7]">{post.title}</h3>
                      {post.caption && <p className="line-clamp-2 text-xs text-[#9ba1a6]">{post.caption}</p>}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCycleStatus(post.id)}
                        className="flex items-center gap-1 rounded-md border border-white/10 bg-[#1c2026] px-2.5 py-1.5 text-xs text-[#f4f5f7] hover:bg-white/10 whitespace-nowrap"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Ubah Status
                      </button>
                      <button
                        type="button"
                        onClick={() => setScheduledPosts((prev) => prev.filter((p) => p.id !== post.id))}
                        aria-label={`Hapus jadwal ${post.title}`}
                        className="rounded-md p-2 text-[#9ba1a6] hover:bg-[#e5484d]/15 hover:text-[#ff8a8e]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
