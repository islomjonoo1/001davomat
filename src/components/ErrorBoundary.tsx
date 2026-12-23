import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let readable = 'Kutilmagan xatolik yuz berdi. Sahifani yangilab ko‘ring.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) {
        if (parsed.error.includes('Quota exceeded')) {
          readable = 'Kunlik ma’lumotlar bazasi limiti tugadi. Ertaga qayta urinib ko‘ring.';
        } else if (parsed.error.includes('Missing or insufficient permissions')) {
          readable = 'Ruxsat yetarli emas. Qaytadan tizimga kirib ko‘ring.';
        }
      }
    } catch {
      if (error.message.includes('Quota exceeded')) {
        readable = 'Kunlik ma’lumotlar bazasi limiti tugadi. Ertaga qayta urinib ko‘ring.';
      }
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F5F7] dark:bg-black text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#1C1C1E] rounded-[24px] p-8 text-center shadow-[0_8px_30px_rgba(0,0,0,0.06)] dark:shadow-none dark:border dark:border-[#38383A]">
            <h1 className="text-xl font-semibold tracking-tight mb-2">
              Xatolik yuz berdi
            </h1>
            <p className="text-sm text-[#6E6E73] dark:text-[#98989D] mb-6 leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="apple-btn-primary inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-[14px] text-sm font-medium whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Qayta yuklash
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
