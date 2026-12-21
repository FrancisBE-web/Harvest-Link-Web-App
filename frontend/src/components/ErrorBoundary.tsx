import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = { children: ReactNode; resetKey?: string };
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) console.error('[ui] render error', error, info.componentStack);
  }

  override componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="center-pad">
        <div className="info-card stack" style={{ maxWidth: 440, textAlign: 'center' }}>
          <h2>This screen hit a problem</h2>
          <p className="muted">Your data is safe. Reload the page to try again.</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <button type="button" className="button button-primary" onClick={() => window.location.reload()}>
              Reload
            </button>
            <button type="button" className="button button-outline" onClick={() => this.setState({ error: null })}>
              Dismiss
            </button>
          </div>
        </div>
      </div>
    );
  }
}
