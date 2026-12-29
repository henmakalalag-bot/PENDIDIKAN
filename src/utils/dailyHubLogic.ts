export type DailyTimeSlot = 'Pagi' | 'Siang' | 'Sore' | 'Malam';

export interface DailyTask {
  id: string;
  slot: DailyTimeSlot;
  title: string;
  done: boolean;
}

export interface ShoppingItem {
  id: string;
  name: string;
  qty: number;
  estimatedPrice: number;
  bought: boolean;
}

export interface BudgetEntry {
  id: string;
  type: 'income' | 'expense';
  label: string;
  amount: number;
  date: string;
}

export type AppLinkCategory = 'all' | 'belanja' | 'transport' | 'harian';

export interface DailyAppLink {
  id: string;
  name: string;
  category: Exclude<AppLinkCategory, 'all'>;
  description: string;
  url: string;
  searchUrlTemplate?: string;
}

export const DAILY_APP_CATEGORIES: Array<{ id: AppLinkCategory; label: string }> = [
  { id: 'all', label: 'Semua Layanan' },
  { id: 'belanja', label: 'Belanja & Marketplace' },
  { id: 'transport', label: 'Makan & Perjalanan' },
  { id: 'harian', label: 'Kesehatan & Utilitas' },
];

export const DAILY_APP_LINKS: DailyAppLink[] = [
  {
    id: 'shopee',
    name: 'Shopee',
    category: 'belanja',
    description: 'Belanja kebutuhan harian, alat sekolah, elektronik, dan promo gratis ongkir.',
    url: 'https://shopee.co.id/',
    searchUrlTemplate: 'https://shopee.co.id/search?keyword={q}',
  },
  {
    id: 'tokopedia',
    name: 'Tokopedia',
    category: 'belanja',
    description: 'Marketplace lokal lengkap untuk buku, perangkat kerja, rumah tangga, dan tagihan.',
    url: 'https://www.tokopedia.com/',
    searchUrlTemplate: 'https://www.tokopedia.com/search?st=product&q={q}',
  },
  {
    id: 'lazada',
    name: 'Lazada',
    category: 'belanja',
    description: 'Produk pilihan LazMall, kebutuhan dapur, dan perlengkapan gadget.',
    url: 'https://www.lazada.co.id/',
    searchUrlTemplate: 'https://www.lazada.co.id/catalog/?q={q}',
  },
  {
    id: 'blibli',
    name: 'Blibli',
    category: 'belanja',
    description: 'Belanja terpercaya untuk produk resmi, elektronik, bahan makanan, dan tiket.',
    url: 'https://www.blibli.com/',
    searchUrlTemplate: 'https://www.blibli.com/cari/{q}',
  },
  {
    id: 'tiktok-shop',
    name: 'TikTok Shop',
    category: 'belanja',
    description: 'Temukan produk populer dari kreator dan ulasan video langsung.',
    url: 'https://shop-id.tokopedia.com/',
  },
  {
    id: 'bukalapak',
    name: 'Bukalapak',
    category: 'belanja',
    description: 'Belanja online, pulsa, token listrik, dan kebutuhan warung/UMKM.',
    url: 'https://www.bukalapak.com/',
    searchUrlTemplate: 'https://www.bukalapak.com/products?search%5Bkeywords%5D={q}',
  },
  {
    id: 'klikindomaret',
    name: 'KlikIndomaret',
    category: 'belanja',
    description: 'Belanja sembako, minuman, dan kebutuhan minimarket diantar ke rumah.',
    url: 'https://www.klikindomaret.com/',
    searchUrlTemplate: 'https://www.klikindomaret.com/search/?key={q}',
  },
  {
    id: 'alfagift',
    name: 'Alfagift',
    category: 'belanja',
    description: 'Kebutuhan sehari-hari Alfamart lengkap dengan promo member dan pengantaran.',
    url: 'https://alfagift.id/',
  },
  {
    id: 'gojek',
    name: 'Gojek & GoFood',
    category: 'transport',
    description: 'Transportasi harian, pesan makanan cepat, dan kirim paket instan.',
    url: 'https://www.gojek.com/id-id/',
  },
  {
    id: 'grab',
    name: 'Grab & GrabMart',
    category: 'transport',
    description: 'Ojek/taksi online, pesan makan, dan belanja kebutuhan pasar segar.',
    url: 'https://www.grab.com/id/',
  },
  {
    id: 'traveloka',
    name: 'Traveloka',
    category: 'transport',
    description: 'Tiket pesawat, kereta api, hotel, dan kebutuhan perjalanan keluarga.',
    url: 'https://www.traveloka.com/id-id',
  },
  {
    id: 'kai',
    name: 'KAI Resmi',
    category: 'transport',
    description: 'Cek jadwal dan pesan tiket kereta api antar kota di Indonesia.',
    url: 'https://booking.kai.id/',
  },
  {
    id: 'halodoc',
    name: 'Halodoc',
    category: 'harian',
    description: 'Konsultasi dokter online, beli obat tebus resep, dan informasi kesehatan.',
    url: 'https://www.halodoc.com/',
  },
  {
    id: 'alodokter',
    name: 'Alodokter',
    category: 'harian',
    description: 'Artikel kesehatan tepercaya dalam Bahasa Indonesia dan buat janji dokter.',
    url: 'https://www.alodokter.com/',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp Web',
    category: 'harian',
    description: 'Komunikasi cepat dengan keluarga, teman belajar, guru, dan pelanggan.',
    url: 'https://web.whatsapp.com/',
  },
  {
    id: 'gmaps',
    name: 'Google Maps',
    category: 'harian',
    description: 'Pencarian alamat, rute perjalanan, SPBU, apotek, dan toko terdekat.',
    url: 'https://www.google.com/maps',
    searchUrlTemplate: 'https://www.google.com/maps/search/{q}',
  },
  {
    id: 'gcal',
    name: 'Google Calendar',
    category: 'harian',
    description: 'Atur jadwal kuliah, rapat, ibadah, dan pengingat penting lintas perangkat.',
    url: 'https://calendar.google.com/',
  },
  {
    id: 'gkeep',
    name: 'Google Keep',
    category: 'harian',
    description: 'Catatan kilat dan daftar belanja yang tersinkron di ponsel dan laptop.',
    url: 'https://keep.google.com/',
  },
];

export const INITIAL_DAILY_TASKS: DailyTask[] = [
  { id: 'dt-1', slot: 'Pagi', title: 'Doa, minum air putih & olahraga ringan 15 menit', done: false },
  { id: 'dt-2', slot: 'Pagi', title: 'Review target belajar, kerja & 3 prioritas utama hari ini', done: false },
  { id: 'dt-3', slot: 'Siang', title: 'Selesaikan tugas penting / belajar fokus 25 menit (Pomodoro)', done: false },
  { id: 'dt-4', slot: 'Sore', title: 'Cek kebutuhan belanja, pesan masuk & keuangan harian', done: false },
  { id: 'dt-5', slot: 'Malam', title: 'Evaluasi singkat hari ini & siapkan rencana besok', done: false },
];

export const INITIAL_SHOPPING_LIST: ShoppingItem[] = [
  { id: 'sh-1', name: 'Buku catatan & pulpen belajar', qty: 1, estimatedPrice: 35000, bought: false },
  { id: 'sh-2', name: 'Air mineral & kebutuhan dapur harian', qty: 1, estimatedPrice: 50000, bought: false },
];

export const INITIAL_BUDGET_ENTRIES: BudgetEntry[] = [
  { id: 'bg-1', type: 'income', label: 'Anggaran Bulanan / Pemasukan Awal', amount: 1500000, date: new Date().toISOString().slice(0, 10) },
  { id: 'bg-2', type: 'expense', label: 'Kebutuhan Makan & Transport', amount: 120000, date: new Date().toISOString().slice(0, 10) },
];

export function buildMarketplaceSearchUrl(template: string, keyword: string): string {
  return template.replace('{q}', encodeURIComponent(keyword.trim()));
}

export function sumShoppingTotal(items: ShoppingItem[]): { totalAll: number; totalRemaining: number } {
  let totalAll = 0;
  let totalRemaining = 0;
  for (const item of items) {
    const line = Math.max(0, Number(item.qty) || 0) * Math.max(0, Number(item.estimatedPrice) || 0);
    totalAll += line;
    if (!item.bought) totalRemaining += line;
  }
  return { totalAll, totalRemaining };
}

export function sumBudgetTotals(entries: BudgetEntry[]): { income: number; expense: number; balance: number } {
  let income = 0;
  let expense = 0;
  for (const e of entries) {
    const amt = Math.max(0, Number(e.amount) || 0);
    if (e.type === 'income') income += amt;
    else expense += amt;
  }
  return { income, expense, balance: income - expense };
}

export function formatIdr(value: number): string {
  return `Rp ${Math.round(value).toLocaleString('id-ID')}`;
}
