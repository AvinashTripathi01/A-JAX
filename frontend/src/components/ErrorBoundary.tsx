import { Component, type ReactNode } from "react";
export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main>
        <div className="error" role="alert">
          <h1>This view could not load.</h1>
          <p>Saved records remain in your local database. Reload to retry.</p>
          <button onClick={() => location.reload()}>Reload workspace</button>
        </div>
      </main>
    ) : (
      this.props.children
    );
  }
}
