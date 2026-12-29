import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Copy,
  Download,
  ExternalLink,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  buildMarketplaceSearchUrl,
  DAILY_APP_CATEGORIES,
  DAILY_APP_LINKS,
  formatIdr,
  sumBudgetTotals,
  sumShoppingTotal,
  type AppLinkCategory,
  type BudgetEntry,
  type DailyTask,
  type DailyTimeSlot,
  type ShoppingItem,
} from '../utils/dailyHubLogic';
import { downloadTextFile } from '../utils/videoExporter';
import { ToolGuideBar } from './ToolGuideBar';

interface DailyLifeHubViewProps {
  tasks: DailyTask[];
  setTasks: React.Dispatch<React.SetStateAction<DailyTask[]>>;
  shopping: ShoppingItem[];
  setShopping: React.Dispatch<React.SetStateAction<ShoppingItem[]>>;
  budget: BudgetEntry[];
  setBudget: React.Dispatch<React.SetStateAction<BudgetEntry[]>>;
}

type DailySubTab = 'belanja-app' | 'rutinitas' | 'daftar-belanja' | 'keuangan';

const SLOTS: DailyTimeSlot[] = ['Pagi', 'Siang', 'Sore', 'Malam'];

export const DailyLifeHubView: React.FC<DailyLifeHubViewProps> = ({
  tasks,
  setTasks,
  shopping,
  setShopping,
  budget,
  setBudget,
}) => {
  const [subTab, setSubTab] = useState<DailySubTab>('belanja-app');

  // Apps & marketplace search
  const [appCat, setAppCat] = useState<AppLinkCategory>('all');
  const [productQuery, setProductQuery] = useState('');

  // Routine form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSlot, setTaskSlot] = useState<DailyTimeSlot>('Pagi');

  // Shopping form
  const [itemName, setItemName] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [itemPrice, setItemPrice] = useState('');
  const [copyNotice, setCopyNotice] = useState<string | null>(null);

  // Budget form
  const [bgType, setBgType] = useState<'income' | 'expense'>('expense');
  const [bgLabel, setBgLabel] = useState('');
  const [bgAmount, setBgAmount] = useState('');

  const filteredApps = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return DAILY_APP_LINKS.filter((app) => {
      const catOk = appCat === 'all' || app.category === appCat;
      const matchOk = !q || app.searchUrlTemplate || app.name.toLowerCase().includes(q) || app.description.toLowerCase().includes(q);
      return catOk && matchOk;
    });
  }, [appCat, productQuery]);

  const shoppingTotals = useMemo(() => sumShoppingTotal(shopping), [shopping]);
  const budgetTotals = useMemo(() => sumBudgetTotals(budget), [budget]);
  const doneTaskCount = useMemo(() => tasks.filter((t) => t.done).length, [tasks]);

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setTasks((prev) => [
      ...prev,
      { id: `dt-${Date.now()}`, slot: taskSlot, title: taskTitle.trim(), done: false },
    ]);
    setTaskTitle('');
  };

  const handleAddShopping = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;
    setShopping((prev) => [
      ...prev,
      {
        id: `sh-${Date.now()}`,
        name: itemName.trim(),
        qty: Math.max(1, Number(itemQty) || 1),
        estimatedPrice: Math.max(0, Number(itemPrice) || 0),
        bought: false,
      },
    ]);
    setItemName('');
    setItemQty('1');
    setItemPrice('');
  };

  const handleCopyShoppingList = async () => {
    const lines = shopping.map(
      (s) => `${s.bought ? '[x]' : '[ ]'} ${s.name} (${s.qty}x) — ${formatIdr(s.qty * s.estimatedPrice)}`,
    );
    const text = `Daftar Belanja HM Creatife Studio\n${lines.join('\n')}\nSisa Estimasi: ${formatIdr(shoppingTotals.totalRemaining)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopyNotice('Daftar belanja berhasil disalin.');
      window.setTimeout(() => setCopyNotice(null), 2200);
    } catch {
      downloadTextFile(text, 'daftar-belanja-hm.txt');
    }
  };

  const handleAddBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(bgAmount);
    if (!bgLabel.trim() || !amt || amt <= 0) return;
    setBudget((prev) => [
      {
        id: `bg-${Date.now()}`,
        type: bgType,
        label: bgLabel.trim(),
        amount: amt,
        date: new Date().toISOString().slice(0, 10),
      },
      ...prev,
    ]);
    setBgLabel('');
    setBgAmount('');
  };

  return (
    <div className="mx-auto max-w-[1320px] space-y-6 p-5 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Keseharian, Belanja &amp; Layanan Harian</h1>
          <p className="mt-1 text-sm text-[#9ba1a6]">
            Atur rutinitas harian, daftar belanja, keuangan sederhana, serta akses sinkron pencarian cepat ke Shopee, Tokopedia, Lazada, Blibli, dan 14 aplikasi kebutuhan harian lainnya.
          </p>
        </div>
        <div className="text-xs text-[#c7cdd4] tabular-nums shrink-0">
          Rutinitas {doneTaskCount}/{tasks.length} · Saldo <strong className="text-[#8ee3b7]">{formatIdr(budgetTotals.balance)}</strong>
        </div>
      </div>

      <ToolGuideBar
        title="Pusat Keseharian & Belanja"
        summary="Semua kebutuhan harian dan tautan belanja terpercaya dalam satu tempat."
        steps={[
          'Ketik nama barang di kotak pencarian lalu klik Cari di Shopee, Tokopedia, Lazada, atau Blibli.',
          'Catat rutinitas harian Pagi–Malam serta daftar belanja agar tidak ada yang terlewat.',
          'Pantau pemasukan dan pengeluaran harian secara otomatis & offline di perangkat Anda.',
        ]}
        outputs={['Offline Lokal', 'Tautan Resmi']}
      />

      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {(
          [
            { id: 'belanja-app', label: 'Shopee, Tokopedia & Aplikasi', icon: ShoppingBag },
            { id: 'rutinitas', label: 'Rutinitas Harian', icon: CheckCircle2 },
            { id: 'daftar-belanja', label: 'Daftar Belanja', icon: Search },
            { id: 'keuangan', label: 'Keuangan Harian', icon: Wallet },
          ] as Array<{ id: DailySubTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-medium whitespace-nowrap ${
                subTab === t.id
                  ? 'border-[#e5484d]/60 bg-[#e5484d]/15 text-white'
                  : 'border-white/10 bg-[#15181c] text-[#9ba1a6] hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: MARKETPLACE & DAILY APPS */}
      {subTab === 'belanja-app' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-lg border border-white/10 bg-[#15181c] p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {DAILY_APP_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setAppCat(cat.id)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                    appCat === cat.id
                      ? 'border-[#e5484d]/60 bg-[#e5484d]/20 text-white'
                      : 'border-white/10 bg-[#0e1013] text-[#9ba1a6] hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
            <div className="relative w-full lg:w-80">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#787f85]" />
              <input
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                placeholder="Cari barang di Shopee, Tokopedia, dll..."
                className="w-full rounded-md border border-white/12 bg-[#0e1013] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-[#646b72]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredApps.map((app) => {
              const targetUrl =
                productQuery.trim() && app.searchUrlTemplate
                  ? buildMarketplaceSearchUrl(app.searchUrlTemplate, productQuery)
                  : app.url;
              return (
                <article
                  key={app.id}
                  className="flex flex-col justify-between rounded-lg border border-white/10 bg-[#15181c] p-4 hover:border-white/20"
                >
                  <div>
                    <h2 className="text-sm font-semibold text-white">{app.name}</h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#9ba1a6]">{app.description}</p>
                  </div>
                  <a
                    href={targetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-flex items-center gap-1.5 border-t border-white/8 pt-3 text-xs font-medium text-[#e5484d] hover:text-[#ff787c]"
                  >
                    {productQuery.trim() && app.searchUrlTemplate
                      ? `Cari "${productQuery.trim().slice(0, 22)}" di ${app.name}`
                      : `Buka ${app.name}`}
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: RUTINITAS HARIAN */}
      {subTab === 'rutinitas' && (
        <div className="space-y-4">
          <form onSubmit={handleAddTask} className="flex flex-wrap gap-2 rounded-lg border border-white/10 bg-[#15181c] p-4">
            <select
              value={taskSlot}
              onChange={(e) => setTaskSlot(e.target.value as DailyTimeSlot)}
              aria-label="Waktu rutinitas"
              className="rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white"
            >
              {SLOTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <input
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Tambah kegiatan sehari-hari..."
              className="min-w-[200px] flex-1 rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white hover:bg-[#d1343c]"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </button>
            <button
              type="button"
              onClick={() => setTasks((prev) => prev.map((t) => ({ ...t, done: false })))}
              className="flex items-center gap-1.5 rounded-md border border-white/12 bg-white/5 px-3 py-2 text-xs text-[#f4f5f7] hover:bg-white/10"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Hari Ini
            </button>
          </form>

          <div className="grid gap-4 md:grid-cols-2">
            {SLOTS.map((slot) => {
              const list = tasks.filter((t) => t.slot === slot);
              return (
                <div key={slot} className="space-y-2 rounded-lg border border-white/10 bg-[#15181c] p-4">
                  <h2 className="text-sm font-semibold text-[#ffd28a]">{slot}</h2>
                  {list.length === 0 ? (
                    <p className="text-xs text-[#787f85]">Belum ada kegiatan dijadwalkan.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {list.map((t) => (
                        <div key={t.id} className="flex items-center justify-between gap-2 rounded-md border border-white/8 bg-[#0e1013] p-2.5">
                          <button
                            type="button"
                            onClick={() => setTasks((prev) => prev.map((item) => (item.id === t.id ? { ...item, done: !item.done } : item)))}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs"
                          >
                            {t.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-[#30a46c]" /> : <Circle className="h-4 w-4 shrink-0 text-[#646b72]" />}
                            <span className={t.done ? 'line-through text-[#787f85]' : 'text-[#e2e5ea]'}>{t.title}</span>
                          </button>
                          <button
                            type="button"
                            aria-label="Hapus kegiatan"
                            onClick={() => setTasks((prev) => prev.filter((item) => item.id !== t.id))}
                            className="text-[#787f85] hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: DAFTAR BELANJA + SINKRON SHOPEE/TOKOPEDIA */}
      {subTab === 'daftar-belanja' && (
        <div className="space-y-4">
          <form onSubmit={handleAddShopping} className="flex flex-wrap gap-2 rounded-lg border border-white/10 bg-[#15181c] p-4">
            <input
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Nama barang (mis. beras, headset, buku tulis)"
              className="min-w-[200px] flex-1 rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white"
            />
            <input
              type="number"
              min={1}
              value={itemQty}
              onChange={(e) => setItemQty(e.target.value)}
              aria-label="Jumlah"
              className="w-20 rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white"
            />
            <input
              type="number"
              min={0}
              value={itemPrice}
              onChange={(e) => setItemPrice(e.target.value)}
              placeholder="Harga est. (Rp)"
              className="w-36 rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white hover:bg-[#d1343c]"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </button>
          </form>

          <div className="rounded-lg border border-white/10 bg-[#15181c] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-3">
              <div className="text-xs text-[#c7cdd4] tabular-nums">
                Total Estimasi: <strong className="text-white">{formatIdr(shoppingTotals.totalAll)}</strong> · Belum Dibeli:{' '}
                <strong className="text-[#ffd28a]">{formatIdr(shoppingTotals.totalRemaining)}</strong>
              </div>
              <div className="flex items-center gap-2">
                {copyNotice && <span className="text-[11px] text-[#8ee3b7]">{copyNotice}</span>}
                <button
                  type="button"
                  onClick={() => void handleCopyShoppingList()}
                  className="inline-flex items-center gap-1 rounded border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] text-white hover:bg-white/10"
                >
                  <Copy className="h-3 w-3" />
                  Salin Daftar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const txt = shopping
                      .map((s) => `${s.bought ? '[x]' : '[ ]'} ${s.name} (${s.qty}x) - ${formatIdr(s.qty * s.estimatedPrice)}`)
                      .join('\n');
                    downloadTextFile(txt, 'daftar-belanja-hm.txt');
                  }}
                  className="inline-flex items-center gap-1 rounded border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] text-white hover:bg-white/10"
                >
                  <Download className="h-3 w-3" />
                  .TXT
                </button>
              </div>
            </div>

            {shopping.map((item) => (
              <div key={item.id} className="flex flex-col gap-2 rounded-md border border-white/8 bg-[#0e1013] p-3 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => setShopping((prev) => prev.map((s) => (s.id === item.id ? { ...s, bought: !s.bought } : s)))}
                  className="flex min-w-0 items-center gap-2.5 text-left"
                >
                  {item.bought ? <CheckCircle2 className="h-4 w-4 shrink-0 text-[#30a46c]" /> : <Circle className="h-4 w-4 shrink-0 text-[#646b72]" />}
                  <div className="min-w-0">
                    <p className={`truncate text-xs font-medium ${item.bought ? 'line-through text-[#787f85]' : 'text-white'}`}>
                      {item.name} ({item.qty}x)
                    </p>
                    <p className="text-[11px] text-[#9ba1a6] tabular-nums">
                      Est. {formatIdr(item.qty * item.estimatedPrice)}
                    </p>
                  </div>
                </button>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <a
                    href={buildMarketplaceSearchUrl('https://shopee.co.id/search?keyword={q}', item.name)}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-medium text-[#ff9fa2] hover:bg-white/10"
                  >
                    Shopee ↗
                  </a>
                  <a
                    href={buildMarketplaceSearchUrl('https://www.tokopedia.com/search?st=product&q={q}', item.name)}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-medium text-[#8ee3b7] hover:bg-white/10"
                  >
                    Tokopedia ↗
                  </a>
                  <a
                    href={buildMarketplaceSearchUrl('https://www.lazada.co.id/catalog/?q={q}', item.name)}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-medium text-[#ffd28a] hover:bg-white/10"
                  >
                    Lazada ↗
                  </a>
                  <button
                    type="button"
                    aria-label="Hapus barang"
                    onClick={() => setShopping((prev) => prev.filter((s) => s.id !== item.id))}
                    className="rounded p-1 text-[#787f85] hover:bg-white/10 hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: KEUANGAN HARIAN */}
      {subTab === 'keuangan' && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-white/10 bg-[#15181c] p-4">
              <p className="text-xs text-[#9ba1a6]">Total Pemasukan</p>
              <p className="mt-1 font-mono text-xl font-bold text-[#8ee3b7] tabular-nums">{formatIdr(budgetTotals.income)}</p>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#15181c] p-4">
              <p className="text-xs text-[#9ba1a6]">Total Pengeluaran</p>
              <p className="mt-1 font-mono text-xl font-bold text-[#ff9fa2] tabular-nums">{formatIdr(budgetTotals.expense)}</p>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#15181c] p-4">
              <p className="text-xs text-[#9ba1a6]">Sisa Saldo</p>
              <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">{formatIdr(budgetTotals.balance)}</p>
            </div>
          </div>

          <form onSubmit={handleAddBudget} className="flex flex-wrap gap-2 rounded-lg border border-white/10 bg-[#15181c] p-4">
            <select
              value={bgType}
              onChange={(e) => setBgType(e.target.value as 'income' | 'expense')}
              aria-label="Jenis catatan keuangan"
              className="rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white"
            >
              <option value="expense">Pengeluaran</option>
              <option value="income">Pemasukan</option>
            </select>
            <input
              value={bgLabel}
              onChange={(e) => setBgLabel(e.target.value)}
              placeholder="Keterangan (mis. makan siang, jual desain)"
              className="min-w-[200px] flex-1 rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white"
            />
            <input
              type="number"
              min={1}
              value={bgAmount}
              onChange={(e) => setBgAmount(e.target.value)}
              placeholder="Nominal (Rp)"
              className="w-36 rounded-md border border-white/12 bg-[#0e1013] px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white hover:bg-[#d1343c]"
            >
              <Plus className="h-3.5 w-3.5" />
              Catat
            </button>
          </form>

          <div className="divide-y divide-white/8 rounded-lg border border-white/10 bg-[#15181c] px-4">
            {budget.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-2 py-3 text-xs">
                <div>
                  <p className="font-medium text-white">{entry.label}</p>
                  <p className="text-[11px] text-[#787f85]">{entry.date}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0 tabular-nums">
                  <span className={entry.type === 'income' ? 'font-mono text-[#8ee3b7]' : 'font-mono text-[#ff9fa2]'}>
                    {entry.type === 'income' ? '+' : '−'} {formatIdr(entry.amount)}
                  </span>
                  <button
                    type="button"
                    aria-label="Hapus transaksi"
                    onClick={() => setBudget((prev) => prev.filter((item) => item.id !== entry.id))}
                    className="text-[#787f85] hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
