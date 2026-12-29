import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  title?: string;
  compact?: boolean;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isChunkError: boolean;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '', isChunkError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'Terjadi kesalahan aplikasi.';
    const isChunkError =
      /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk/i.test(
        readable,
      );
    if (isChunkError) {
      readable = 'Modul halaman gagal dimuat sementara karena pembaruan server atau koneksi terputus. Silakan muat ulang halaman.';
    }
    try {
      const parsed = JSON.parse(error.message);
      if (parsed?.error) {
        readable = `Akses database ditolak atau gagal (${parsed.operationType}): ${parsed.error}`;
      }
    } catch {
      // Keep original error message
    }
    return { hasError: true, message: readable, isChunkError };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[ErrorBoundary]', error, errorInfo.componentStack);
  }

  render() {
    if (this.state.hasError) {
      const heading = this.props.title || 'Terjadi Kendala Aplikasi';
      const wrapperClass = this.props.compact
        ? 'w-full flex items-center justify-center p-4 sm:p-8'
        : 'min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6';
      return (
        <div className={wrapperClass}>
          <div className="max-w-md w-full rounded-xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h2 className="text-base font-semibold">{heading}</h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {this.state.message}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {!this.state.isChunkError && (
                <button
                  type="button"
                  onClick={() => this.setState({ hasError: false, message: '', isChunkError: false })}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Coba Lagi
                </button>
              )}
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
              >
                Muat Ulang Halaman
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
