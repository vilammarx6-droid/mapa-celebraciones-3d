import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Mapa Celebraciones ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0b253a] text-[#fffbeb] flex items-center justify-center p-4">
          <div className="surface-raised max-w-md w-full rounded-2xl p-6 text-center space-y-4">
            <AlertTriangle className="w-8 h-8 text-[#fbbf24] mx-auto" strokeWidth={1.75} />
            <h1 className="font-editorial text-2xl font-bold">
              Ocurrió un problema con la vista 3D
            </h1>
            <p className="text-sm text-[#d9f2ec]">
              No se pudo renderizar el globo interactivo en este intento. Recarga la página para
              continuar explorando celebraciones del mundo.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
              Recargar mapa
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
