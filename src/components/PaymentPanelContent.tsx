import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  LogIn,
  LogOut,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  APP_PRICE_IDR,
  DANA_NUMBER,
  FREE_COMMAND_LIMIT,
  QRIS_CODE,
  QRIS_IMAGE_PATH,
  QRIS_MERCHANT_NAME,
  QRIS_NMID,
} from '../constants/payment';
import { useAccess } from '../contexts/AccessContext';
import { formatRupiah, getAccessStatusLabel, type PaymentMethod } from '../utils/accessLogic';

interface PaymentPanelContentProps {
  reason?: string | null;
  compact?: boolean;
}

export const PaymentPanelContent: React.FC<PaymentPanelContentProps> = ({ reason, compact = false }) => {
  const {
    user,
    isOwner,
    accessStatus,
    commandsUsed,
    remainingCommands,
    hasFullAccess,
    myRequests,
    authBusy,
    authError,
    signInWithGoogle,
    signOutAccount,
    submitPaymentRequest,
  } = useAccess();

  const [method, setMethod] = useState<PaymentMethod>('DANA');
  const [senderName, setSenderName] = useState('');
  const [senderRef, setSenderRef] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [copiedDana, setCopiedDana] = useState(false);

  const handleCopyDana = async () => {
    try {
      await navigator.clipboard.writeText(DANA_NUMBER);
      setCopiedDana(true);
      window.setTimeout(() => setCopiedDana(false), 2000);
    } catch {
      setFormMsg({ type: 'error', text: `Salin manual nomor DANA: ${DANA_NUMBER}` });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg(null);
    setSubmitting(true);
    try {
      const res = await submitPaymentRequest({
        method,
        senderName,
        senderRef,
        note,
      });
      if (res.ok) {
        setSenderName('');
        setSenderRef('');
        setNote('');
        setFormMsg({
          type: 'ok',
          text: 'Notifikasi pembayaran berhasil dikirim ke owner. Akses penuh akan otomatis terbuka setelah dikonfirmasi.',
        });
      } else {
        setFormMsg({ type: 'error', text: res.error });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const latestRequest = myRequests[0] ?? null;

  return (
    <div className="space-y-5">
      {reason && (
        <div
          role="alert"
          className="rounded-md border border-[#e5484d]/40 bg-[#e5484d]/10 px-4 py-3 text-xs leading-relaxed text-[#ffc2c5]"
        >
          {reason}
        </div>
      )}

      {/* Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#121418] px-4 py-3.5">
        <div className="space-y-0.5">
          <p className="text-[11px] uppercase tracking-wider text-[#9ba1a6]">Status Akun Anda</p>
          <p className="flex items-center gap-2 text-sm font-semibold text-[#f4f5f7]">
            {hasFullAccess ? (
              <CheckCircle2 className="h-4 w-4 text-[#30a46c]" aria-hidden="true" />
            ) : accessStatus === 'pending' ? (
              <Clock className="h-4 w-4 text-[#f5a623]" aria-hidden="true" />
            ) : accessStatus === 'rejected' ? (
              <XCircle className="h-4 w-4 text-[#e5484d]" aria-hidden="true" />
            ) : (
              <ShieldCheck className="h-4 w-4 text-[#9ba1a6]" aria-hidden="true" />
            )}
            {getAccessStatusLabel(accessStatus, isOwner)}
          </p>
          {user && (
            <p className="text-xs text-[#9ba1a6]">
              {user.displayName ? `${user.displayName} · ` : ''}
              {user.email}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!hasFullAccess && (
            <div className="text-right">
              <p className="text-[11px] text-[#9ba1a6]">Sisa Uji Coba</p>
              <p className="font-mono text-sm font-semibold text-[#f4f5f7] tabular-nums">
                {remainingCommands}/{FREE_COMMAND_LIMIT} perintah
              </p>
            </div>
          )}
          {user && (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void signOutAccount()}
              className="flex items-center gap-1.5 rounded-md border border-white/12 bg-[#1c2026] px-3 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 disabled:opacity-60 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Keluar
            </button>
          )}
        </div>
      </div>

      {authError && (
        <div role="alert" className="rounded-md border border-[#e5484d]/35 bg-[#e5484d]/10 px-4 py-2.5 text-xs text-[#ffb3b6]">
          {authError}
        </div>
      )}

      {/* Main Split: Payment Methods (DANA + QRIS) + Notification Form */}
      <div className={`grid gap-6 ${compact ? 'md:grid-cols-2' : 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]'}`}>
        {/* Left: Transfer DANA & QRIS */}
        <div className="min-w-0 space-y-4">
          <div className="border-b border-white/8 pb-3">
            <p className="text-xs text-[#9ba1a6]">Biaya Aktivasi Akses Penuh (Sekali Bayar)</p>
            <p className="mt-1 font-mono text-3xl font-bold tracking-tight text-white tabular-nums">
              {formatRupiah(APP_PRICE_IDR)}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#9ba1a6]">
              Sebelum dikonfirmasi owner, Anda dapat menggunakan hingga{' '}
              <span className="font-semibold text-[#f4f5f7]">{FREE_COMMAND_LIMIT} perintah</span>. Setelah
              pembayaran dikonfirmasi, seluruh fitur terbuka tanpa batas.
            </p>
          </div>

          {/* DANA Box */}
          <div className="rounded-lg border border-white/10 bg-[#121418] p-4">
            <p className="text-xs font-semibold text-[#f4f5f7]">Opsi 1 · Transfer Akun DANA</p>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-[#9ba1a6]">Nomor DANA Owner</p>
                <p
                  data-testid="dana-number"
                  className="font-mono text-lg font-bold tracking-wide text-white tabular-nums"
                >
                  {DANA_NUMBER}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyDana()}
                className="flex items-center gap-1.5 rounded-md border border-white/12 bg-[#1c2026] px-3 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 whitespace-nowrap"
              >
                {copiedDana ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#30a46c]" aria-hidden="true" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Salin Nomor
                  </>
                )}
              </button>
            </div>
          </div>

          {/* QRIS Box */}
          <div className="rounded-lg border border-white/10 bg-[#121418] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#f4f5f7]">Opsi 2 · Scan Kode QRIS</p>
              <span className="font-mono text-[11px] text-[#9ba1a6]">NMID: {QRIS_NMID}</span>
            </div>
            <div className="overflow-hidden rounded-md border border-white/10 bg-black">
              <img
                src={QRIS_IMAGE_PATH}
                alt={`Kode QRIS ${QRIS_MERCHANT_NAME} untuk pembayaran ${formatRupiah(APP_PRICE_IDR)}`}
                data-testid="qris-payment-image"
                className={`mx-auto w-full object-contain ${compact ? 'max-h-[300px]' : 'max-h-[380px]'}`}
              />
            </div>
            <p className="mt-2.5 text-center text-xs font-medium text-[#f4f5f7]">
              {QRIS_MERCHANT_NAME} · {QRIS_CODE}
            </p>
            <p className="mt-0.5 text-center text-[11px] text-[#9ba1a6]">
              Dapat dipindai dari DANA, OVO, GoPay, ShopeePay, BCA Mobile, Mandiri, BRI, dan semua aplikasi berlogo QRIS.
            </p>
          </div>
        </div>

        {/* Right: Notification Form */}
        <div className="min-w-0 space-y-4">
          <div className="rounded-lg border border-white/10 bg-[#121418] p-5">
            <h3 className="text-sm font-semibold text-[#f4f5f7]">Kirim Notifikasi Pembayaran</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#9ba1a6]">
              Setelah transfer {formatRupiah(APP_PRICE_IDR)}, kirim detail transaksi di bawah agar owner segera mengonfirmasi dan membuka akses penuh Anda.
            </p>

            {hasFullAccess ? (
              <div className="mt-4 rounded-md border border-[#30a46c]/30 bg-[#30a46c]/10 p-4 text-xs leading-relaxed text-[#b7f0d3]">
                {isOwner
                  ? 'Anda masuk sebagai owner aplikasi dengan akses penuh tanpa batas.'
                  : 'Pembayaran Anda telah dikonfirmasi oleh owner. Selamat menggunakan seluruh fitur HM Creatife Studio tanpa batas.'}
              </div>
            ) : !user ? (
              <div className="mt-4 space-y-3 rounded-md border border-white/10 bg-[#15181c] p-4">
                <p className="text-xs leading-relaxed text-[#d4d8dd]">
                  Masuk dengan akun Google Anda terlebih dahulu agar notifikasi pembayaran dan aktivasi akses penuh tersimpan aman pada akun Anda.
                </p>
                <p className="text-[11px] text-[#9ba1a6] tabular-nums">
                  Penggunaan tamu saat ini: {commandsUsed}/{FREE_COMMAND_LIMIT} perintah terpakai.
                </p>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void signInWithGoogle()}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#e5484d] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#d1343c] disabled:opacity-60"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  {authBusy ? 'Menghubungkan...' : 'Masuk dengan Google untuk Konfirmasi'}
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3.5">
                <div>
                  <span className="block text-xs text-[#9ba1a6]">Metode Pembayaran</span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {(['DANA', 'QRIS'] as PaymentMethod[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMethod(m)}
                        aria-pressed={method === m}
                        className={`rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                          method === m
                            ? 'border-[#e5484d] bg-[#e5484d]/12 text-white'
                            : 'border-white/10 bg-[#1c2026] text-[#9ba1a6] hover:text-white'
                        }`}
                      >
                        {m === 'DANA' ? `DANA (${DANA_NUMBER})` : 'QRIS TOKO SUMBER KARUNIA'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="pay-sender-name" className="block text-xs text-[#9ba1a6]">
                    Nama Pengirim
                  </label>
                  <input
                    id="pay-sender-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7] placeholder:text-[#787f85]"
                  />
                </div>

                <div>
                  <label htmlFor="pay-sender-ref" className="block text-xs text-[#9ba1a6]">
                    {method === 'DANA' ? 'Nomor DANA Pengirim / ID Transaksi' : 'Nomor Referensi QRIS / 4 Digit Terakhir'}
                  </label>
                  <input
                    id="pay-sender-ref"
                    type="text"
                    required
                    minLength={3}
                    maxLength={120}
                    value={senderRef}
                    onChange={(e) => setSenderRef(e.target.value)}
                    placeholder={method === 'DANA' ? 'Contoh: 0812xxxxxxxx' : 'Contoh: REF-8921 / e-wallet pengirim'}
                    className="mt-1 w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7] placeholder:text-[#787f85]"
                  />
                </div>

                <div>
                  <label htmlFor="pay-note" className="block text-xs text-[#9ba1a6]">
                    Catatan / Jam Transfer (Opsional)
                  </label>
                  <textarea
                    id="pay-note"
                    rows={2}
                    maxLength={400}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Contoh: Transfer Rp 20.000 pukul 19:40 WIB"
                    className="mt-1 w-full resize-none rounded-md border border-white/10 bg-[#0e1013] px-3 py-2 text-xs text-[#f4f5f7] placeholder:text-[#787f85]"
                  />
                </div>

                <div className="flex items-center justify-between border-y border-white/8 py-2.5 text-xs">
                  <span className="text-[#9ba1a6]">Nominal yang ditransfer</span>
                  <span className="font-mono font-semibold text-white tabular-nums">{formatRupiah(APP_PRICE_IDR)}</span>
                </div>

                {formMsg && (
                  <div
                    role="status"
                    className={`rounded-md border px-3 py-2 text-xs ${
                      formMsg.type === 'error'
                        ? 'border-[#e5484d]/40 bg-[#e5484d]/10 text-[#ffb3b6]'
                        : 'border-[#30a46c]/35 bg-[#30a46c]/10 text-[#b7f0d3]'
                    }`}
                  >
                    {formMsg.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#e5484d] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#d1343c] disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  {submitting ? 'Mengirim Notifikasi...' : 'Kirim Notifikasi Pembayaran'}
                </button>
              </form>
            )}
          </div>

          {/* Latest customer submission status */}
          {user && latestRequest && (
            <div className="rounded-lg border border-white/10 bg-[#121418] p-4">
              <p className="text-xs font-semibold text-[#f4f5f7]">Riwayat Konfirmasi Terakhir</p>
              <div className="mt-2.5 space-y-2">
                {myRequests.slice(0, 3).map((req) => (
                  <div key={req.id} className="border-t border-white/8 pt-2.5 text-xs first:border-t-0 first:pt-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#f4f5f7]">
                        {req.method} · {formatRupiah(req.amountIdr)}
                      </span>
                      <span
                        className={`font-medium ${
                          req.status === 'confirmed'
                            ? 'text-[#30a46c]'
                            : req.status === 'rejected'
                              ? 'text-[#ff8a8e]'
                              : 'text-[#f5a623]'
                        }`}
                      >
                        {req.status === 'confirmed'
                          ? 'Dikonfirmasi'
                          : req.status === 'rejected'
                            ? 'Ditolak'
                            : 'Menunggu'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#9ba1a6]">
                      {req.senderName} · Ref: {req.senderRef}
                    </p>
                    {req.adminNote && (
                      <p className="mt-1 text-[11px] text-[#d4d8dd]">Catatan owner: {req.adminNote}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
