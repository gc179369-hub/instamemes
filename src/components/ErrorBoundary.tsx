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
    return {
      hasError: true,
      message: error.message || 'Ocorreu um erro inesperado na aplicação.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('InstaMemes ErrorBoundary:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-black text-white flex items-center justify-center p-6">
          <div className="liquid-glass rounded-3xl max-w-md w-full p-8 text-center space-y-5">
            <h1 className="font-display text-2xl font-bold tracking-tight">
              Algo saiu do ritmo
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Não foi possível carregar este bloco do feed. Recarregue para sincronizar novamente.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="tv-focus liquid-glass-button inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Recarregar InstaMemes
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
