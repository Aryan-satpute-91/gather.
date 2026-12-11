import React from 'react';
import { EmptyState } from './Feedback.jsx';

export default class ErrorBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="app-shell" role="alert">
        <EmptyState title="Something went wrong." description="Reload the page to return to Gather.">
          <button className="button button-dark" onClick={() => window.location.reload()}>Reload page</button>
        </EmptyState>
      </main>
    );
  }
}
