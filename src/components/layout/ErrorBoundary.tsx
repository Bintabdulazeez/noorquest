import { Component, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error('UI error:', error); }
  render() {
    if (!this.state.error) return this.props.children;
    const chunk = /Failed to fetch dynamically imported module|Importing a module script failed/i.test(this.state.error.message);
    return (
      <div role="alert" className="grid min-h-[60dvh] place-items-center p-6">
        <div className="max-w-md rounded-3xl bg-white p-8 text-center shadow-lift">
          <AlertTriangle className="mx-auto size-10 text-gold-500" />
          <h1 className="mt-3 text-xl font-bold">{chunk ? 'A new version is available' : 'Something went wrong'}</h1>
          <p className="mt-2 text-sm text-ink-500">{chunk ? 'Please reload to get the latest version.' : 'Sorry about that. Reloading the page usually fixes it.'}</p>
          <button onClick={() => location.reload()} className="mt-5 rounded-xl bg-royal px-5 py-2.5 font-semibold text-white">Reload</button>
        </div>
      </div>
    );
  }
}
