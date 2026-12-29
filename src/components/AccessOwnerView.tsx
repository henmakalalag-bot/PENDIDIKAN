import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, Clock, LogOut, ShieldCheck, X } from 'lucide-react';
import { APP_PRICE_IDR, FREE_COMMAND_LIMIT } from '../constants/payment';
import { useAccess, type PaymentRequestRecord } from '../contexts/AccessContext';
import { formatRupiah, getAccessStatusLabel } from '../utils/accessLogic';
import { PaymentPanelContent } from './PaymentPanelContent';

type OwnerFilter = 'all' | 'pending' | 'confirmed' | 'rejected';

function formatTimestamp(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Baru saja';
  return ts.toDate().toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AccessOwnerView: React.FC = () => {
  const {
    user,
    isOwner,
    ownerRequests,
    ownerUsers,
    pendingOwnerCount,
    authBusy,
    signOutAccount,
    reviewPaymentRequest,
  } = useAccess();

  const [filter, setFilter] = useState<OwnerFilter>('all');
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [ownerMsg, setOwnerMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const confirmedRequests = useMemo(
    () => ownerRequests.filter((r) => r.status === 'confirmed'),
    [ownerRequests],
  );
  const totalRevenue = confirmedRequests.length * APP_PRICE_IDR;

  const filteredRequests = useMemo(() => {
    if (filter === 'all') return ownerRequests;
    return ownerRequests.filter((r) => r.status === filter);
  }, [ownerRequests, filter]);

  const handleReview = async (req: PaymentRequestRecord, decision: 'confirmed' | 'rejected') => {
    setProcessingId(req.id);
    setOwnerMsg(null);
    try {
      const res = await reviewPaymentRequest(req, decision, adminNotes[req.id] ?? '');
      if (res.ok) {
        setOwnerMsg({
          type: 'ok',
          text:
            decision === 'confirmed'
              ? `Pembayaran dari ${req.senderName} (${req.userEmail}) dikonfirmasi. Akses penuh telah dibuka.`
              : `Pembayaran dari ${req.senderName} (${req.userEmail}) ditandai ditolak.`,
        });
      } else {
        setOwnerMsg({ type: 'error', text: res.error });
      }
    } finally {
      setProcessingId(null);
    }
  };

  if (!isOwner) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 p-5 lg:p-8">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#f4f5f7]">
            Akses Penuh &amp; Pembayaran
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#9ba1a6]">
            Aktifkan akses tanpa batas HM Creatife Studio dengan pembayaran satu kali {formatRupiah(APP_PRICE_IDR)}.
          </p>
        </div>
        <PaymentPanelContent />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-5 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/8 pb-5">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-medium text-[#30a46c]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Panel Owner Terverifikasi
          </p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-[#f4f5f7]">
            Konfirmasi Pembayaran &amp; Akses Pelanggan
          </h1>
          <p className="mt-1 text-xs text-[#9ba1a6]">
            Masuk sebagai {user?.email}. Setiap konfirmasi langsung membuka akses penuh tanpa batas untuk pelanggan.
          </p>
        </div>
        <button
          type="button"
          disabled={authBusy}
          onClick={() => void signOutAccount()}
          className="flex items-center gap-1.5 rounded-md border border-white/12 bg-[#15181c] px-3.5 py-2 text-xs font-medium text-[#f4f5f7] hover:bg-white/10 disabled:opacity-60 whitespace-nowrap"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Keluar Owner
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-white/10 bg-[#15181c] p-4">
          <p className="text-xs text-[#9ba1a6]">Menunggu Konfirmasi</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#f5a623] tabular-nums">{pendingOwnerCount}</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#15181c] p-4">
          <p className="text-xs text-[#9ba1a6]">Pembayaran Dikonfirmasi</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#30a46c] tabular-nums">{confirmedRequests.length}</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#15181c] p-4">
          <p className="text-xs text-[#9ba1a6]">Total Pendapatan</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#f4f5f7] tabular-nums">{formatRupiah(totalRevenue)}</p>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#15181c] p-4">
          <p className="text-xs text-[#9ba1a6]">Pelanggan Terdaftar</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#f4f5f7] tabular-nums">{ownerUsers.length}</p>
        </div>
      </div>

      {ownerMsg && (
        <div
          role="status"
          className={`rounded-md border px-4 py-2.5 text-xs ${
            ownerMsg.type === 'error'
              ? 'border-[#e5484d]/40 bg-[#e5484d]/10 text-[#ffb3b6]'
              : 'border-[#30a46c]/35 bg-[#30a46c]/10 text-[#b7f0d3]'
          }`}
        >
          {ownerMsg.text}
        </div>
      )}

      {/* Payment Notifications Queue */}
      <section className="rounded-lg border border-white/10 bg-[#15181c]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[#f4f5f7]">Notifikasi Pembayaran Masuk</h2>
          <div className="flex flex-wrap items-center gap-1 rounded-md border border-white/10 bg-[#0e1013] p-0.5">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'pending', label: `Menunggu (${pendingOwnerCount})` },
                { id: 'confirmed', label: 'Dikonfirmasi' },
                { id: 'rejected', label: 'Ditolak' },
              ] as { id: OwnerFilter; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === item.id ? 'bg-white/14 text-white' : 'text-[#9ba1a6] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {filteredRequests.length === 0 ? (
          <p className="p-8 text-center text-xs text-[#9ba1a6]">
            Belum ada notifikasi pembayaran pada kategori ini.
          </p>
        ) : (
          <div className="divide-y divide-white/8">
            {filteredRequests.map((req) => {
              const busy = processingId === req.id;
              return (
                <div key={req.id} className="grid gap-4 p-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-center">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                      <span className="font-semibold text-[#f4f5f7]">{req.senderName}</span>
                      <span className="font-mono text-[#f4f5f7] tabular-nums">{formatRupiah(req.amountIdr)}</span>
                      <span className="text-[#9ba1a6]">{req.method}</span>
                      {req.status === 'confirmed' ? (
                        <span className="flex items-center gap-1 text-[#30a46c]">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Dikonfirmasi
                        </span>
                      ) : req.status === 'rejected' ? (
                        <span className="text-[#ff8a8e]">Ditolak</span>
                      ) : (
                        <span className="flex items-center gap-1 text-[#f5a623]">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          Menunggu Konfirmasi
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#9ba1a6]">
                      Akun: {req.userEmail} · Referensi: <span className="font-mono text-[#d4d8dd]">{req.senderRef}</span> · {formatTimestamp(req.createdAt)}
                    </p>
                    {req.note && <p className="text-xs text-[#d4d8dd]">Catatan pelanggan: {req.note}</p>}
                    {req.adminNote && <p className="text-xs text-[#9ba1a6]">Catatan owner: {req.adminNote}</p>}
                  </div>

                  {req.status !== 'confirmed' ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        maxLength={300}
                        aria-label={`Catatan untuk ${req.senderName}`}
                        value={adminNotes[req.id] ?? ''}
                        onChange={(e) => setAdminNotes((prev) => ({ ...prev, [req.id]: e.target.value }))}
                        placeholder="Catatan opsional untuk pelanggan"
                        className="w-full rounded-md border border-white/10 bg-[#0e1013] px-3 py-1.5 text-xs text-[#f4f5f7] placeholder:text-[#787f85]"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleReview(req, 'confirmed')}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#30a46c] px-3 py-2 text-xs font-medium text-white hover:bg-[#278c5b] disabled:opacity-60 whitespace-nowrap"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Konfirmasi &amp; Buka Akses
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleReview(req, 'rejected')}
                          className="flex items-center justify-center gap-1 rounded-md border border-white/12 bg-[#1c2026] px-3 py-2 text-xs font-medium text-[#ff9ea1] hover:bg-[#e5484d]/15 disabled:opacity-60 whitespace-nowrap"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          Tolak
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-right text-xs text-[#9ba1a6]">
                      Disetujui {formatTimestamp(req.reviewedAt)}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Registered Customers Usage Table */}
      <section className="overflow-hidden rounded-lg border border-white/10 bg-[#15181c]">
        <div className="border-b border-white/8 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[#f4f5f7]">Daftar Akun &amp; Pemakaian Perintah</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-white/8 text-[#9ba1a6]">
                <th className="px-5 py-3 font-medium">Nama</th>
                <th className="px-5 py-3 font-medium">Email</th>
                <th className="px-5 py-3 font-medium">Perintah Terpakai</th>
                <th className="px-5 py-3 font-medium">Status Akses</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {ownerUsers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-6 text-center text-[#9ba1a6]">
                    Belum ada pelanggan yang terdaftar.
                  </td>
                </tr>
              ) : (
                ownerUsers.map((u) => {
                  const rowIsOwner = u.email.toLowerCase() === user?.email?.toLowerCase();
                  return (
                    <tr key={u.uid} className="text-[#d4d8dd]">
                      <td className="px-5 py-3 font-medium text-[#f4f5f7]">{u.displayName || '—'}</td>
                      <td className="px-5 py-3">{u.email}</td>
                      <td className="px-5 py-3 font-mono tabular-nums">
                        {u.accessStatus === 'active' || rowIsOwner
                          ? `${u.commandsUsed} (Tanpa batas)`
                          : `${u.commandsUsed}/${FREE_COMMAND_LIMIT}`}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={
                            u.accessStatus === 'active' || rowIsOwner
                              ? 'text-[#30a46c]'
                              : u.accessStatus === 'pending'
                                ? 'text-[#f5a623]'
                                : u.accessStatus === 'rejected'
                                  ? 'text-[#ff8a8e]'
                                  : 'text-[#9ba1a6]'
                          }
                        >
                          {getAccessStatusLabel(u.accessStatus, rowIsOwner)}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Owner reference info for DANA & QRIS */}
      <details className="rounded-lg border border-white/10 bg-[#15181c]">
        <summary className="cursor-pointer px-5 py-3.5 text-xs font-medium text-[#d4d8dd]">
          Lihat detail DANA &amp; QRIS yang ditampilkan kepada pelanggan
        </summary>
        <div className="border-t border-white/8 p-5">
          <PaymentPanelContent compact />
        </div>
      </details>
    </div>
  );
};
