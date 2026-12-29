import React from 'react';
import { X } from 'lucide-react';
import { useAccess } from '../contexts/AccessContext';
import { PaymentPanelContent } from './PaymentPanelContent';

export const PaymentModal: React.FC = () => {
  const { paymentModalOpen, paymentModalReason, closePaymentModal } = useAccess();

  if (!paymentModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-lg border border-white/12 bg-[#15181c]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/8 bg-[#15181c] px-6 py-4">
          <div>
            <h2 id="payment-modal-title" className="text-base font-semibold text-[#f4f5f7]">
              Aktivasi Akses Penuh HM Creatife Studio
            </h2>
            <p className="mt-0.5 text-xs text-[#9ba1a6]">
              Transfer Rp 20.000 via DANA 085248415160 atau scan QRIS, lalu tunggu konfirmasi owner.
            </p>
          </div>
          <button
            type="button"
            onClick={closePaymentModal}
            aria-label="Tutup dialog pembayaran"
            className="rounded-md p-2 text-[#9ba1a6] transition-colors hover:bg-white/8 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-6">
          <PaymentPanelContent reason={paymentModalReason} compact />
        </div>
      </div>
    </div>
  );
};
