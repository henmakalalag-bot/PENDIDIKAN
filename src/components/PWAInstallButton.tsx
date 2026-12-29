import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="flex w-full items-center justify-center gap-2 rounded-md border border-white/12 bg-[#1c2026] px-3 py-2 text-xs font-medium text-[#f4f5f7] transition-colors hover:bg-white/10 whitespace-nowrap"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        Pasang Aplikasi
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-white/12 bg-[#1c2026] px-3 py-2 text-xs font-medium text-[#f4f5f7] transition-colors hover:bg-white/10 whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Pasang di iOS
        </button>
        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-lg border border-white/12 bg-[#15181c] p-6">
              <div className="flex items-start justify-between gap-4">
                <h3 id="ios-install-title" className="text-base font-semibold text-[#f4f5f7]">
                  Pasang HM Creatife Studio
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Tutup panduan instalasi"
                  className="rounded p-1 text-[#9ba1a6] hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-[#9ba1a6]">
                <li>Ketuk tombol <strong className="text-[#f4f5f7]">Bagikan</strong> di bilah Safari.</li>
                <li>Gulir ke bawah lalu pilih <strong className="text-[#f4f5f7]">Tambah ke Layar Utama</strong>.</li>
                <li>Konfirmasi untuk membuka studio secara penuh dan mendukung mode offline.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-md bg-[#e5484d] px-4 py-2 text-sm font-medium text-white hover:bg-[#d1343c]"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
