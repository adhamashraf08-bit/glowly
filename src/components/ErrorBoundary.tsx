import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let message = error.message || 'An unexpected application error occurred.';
    try {
      const parsed = JSON.parse(message) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        message = `Firestore ${parsed.operationType ?? 'operation'} failed (${parsed.path ?? 'database'}): ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error) {
    console.error('Glowly ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FCF9F7] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#EADDE0] rounded-2xl p-8 text-center shadow-sm">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#F8EFEF] text-[#5B1D30] flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-serif text-2xl text-[#23191C] mb-2">Something went wrong</h1>
            <p className="text-sm text-[#6E6165] mb-6 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.hash = '#/';
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#5B1D30] text-white text-sm font-medium hover:bg-[#3F1120] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Return to Glowly Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
