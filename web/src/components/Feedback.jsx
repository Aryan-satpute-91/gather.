import React from 'react';

export function EmptyState({ title, description, children }) {
  return (
    <div className="empty-state">
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {children}
    </div>
  );
}

export function ResourceStatus({ resource, label, quietLoading = false }) {
  if (resource.status === 'loading') {
    return <p className={quietLoading ? 'sr-only' : 'resource-status'} role="status">Loading {label}…</p>;
  }
  if (resource.status !== 'error') return null;
  return (
    <div className="resource-error" role="alert">
      <span>{resource.error}</span>
      <button type="button" className="button-secondary" onClick={resource.reload}>Try again</button>
    </div>
  );
}

export function FeedbackToast({ feedback, onDismiss }) {
  if (!feedback) return null;
  const failed = feedback.type === 'error';
  return (
    <div className={`toast toast-${feedback.type}`} role={failed ? 'alert' : 'status'}>
      {failed ? null : <span aria-hidden="true">✓</span>}
      <span>{feedback.message}</span>
      {failed && <button className="button-icon" onClick={onDismiss} aria-label="Dismiss">×</button>}
    </div>
  );
}
