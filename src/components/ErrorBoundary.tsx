import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = 'Ha ocurrido un error inesperado al conectar con la cuenta.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.toLowerCase().includes('quota exceeded')) {
          readable =
            'Se alcanzó el límite diario de lecturas gratuitas de Firestore. Se restablecerá mañana.';
        } else if (parsed.error.toLowerCase().includes('permission')) {
          readable =
            'No tienes permisos suficientes para completar esta operación en Firestore.';
        } else {
          readable = parsed.error;
        }
      }
    } catch {
      if (error.message) readable = error.message;
    }
    return { hasError: true, message: readable };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--gm-bg)] text-[var(--gm-text)] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl bg-[var(--gm-surface)] border border-[var(--gm-danger-border)] p-6 space-y-4">
            <h2
              className="text-xl font-display font-semibold"
              style={{ color: 'var(--gm-danger-text)' }}
            >
              Problema de sincronización
            </h2>
            <p className="text-sm text-[var(--gm-text-secondary)] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[var(--gm-accent)] hover:bg-[var(--gm-accent-hover)] text-[var(--gm-accent-fg)] text-xs font-semibold transition-colors"
            >
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
