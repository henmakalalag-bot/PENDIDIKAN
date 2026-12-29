import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Terjadi kendala tak terduga saat memuat aplikasi.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Terjadi gangguan pada koneksi data atau izin akses. Muat ulang halaman dan coba lagi.';
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string };
        if (parsed?.error) friendly = parsed.error;
      } catch {
        // Keep friendly Indonesian fallback
      }
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#0e1013] p-6 text-[#f4f5f7]">
          <div className="max-w-md space-y-4 rounded-lg border border-white/12 bg-[#15181c] p-6">
            <h1 className="text-base font-semibold text-white">Gagal Memuat Halaman</h1>
            <p className="text-xs leading-relaxed text-[#9ba1a6]">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-md bg-[#e5484d] px-4 py-2 text-xs font-medium text-white hover:bg-[#d1343c]"
            >
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
