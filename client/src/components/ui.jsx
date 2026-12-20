import { useEffect } from 'react';

export function Spinner({ label = 'Loading...' }) {
  return <div className="state"><span className="spinner" aria-hidden="true" /> {label}</div>;
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div className="state state-error" role="alert">
      <p>{message}</p>
      {onRetry && <button className="btn btn-ghost" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Empty({ title, hint, action }) {
  return (
    <div className="state">
      <strong>{title}</strong>
      {hint && <p className="muted">{hint}</p>}
      {action}
    </div>
  );
}

// Handles loading / error / empty for any list query so every list behaves the same way.
export function QueryState({ query, isEmpty, empty, errorText, children }) {
  if (query.isLoading) return <Spinner />;
  if (query.isError) return <ErrorBox message={errorText(query.error)} onRetry={() => query.refetch()} />;
  if (isEmpty) return empty;
  return children;
}

export function Pagination({ meta, onChange }) {
  if (!meta || meta.total === 0) return null;
  return (
    <div className="pagination">
      <span className="muted">Page {meta.page} of {meta.totalPages} · {meta.total} records</span>
      <div>
        <button className="btn btn-ghost" disabled={meta.page <= 1} onClick={() => onChange(meta.page - 1)}>Previous</button>
        <button className="btn btn-ghost" disabled={meta.page >= meta.totalPages} onClick={() => onChange(meta.page + 1)}>Next</button>
      </div>
    </div>
  );
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, error, hint, children }) {
  return (
    <label className={`field ${error ? 'field-invalid' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}

export function StatusBadge({ status }) {
  return <span className={`badge badge-${status.toLowerCase()}`}>{status}</span>;
}

export function ConfirmDialog({ title, message, confirmText, busy, onConfirm, onClose, danger }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p>{message}</p>
      <div className="form-actions">
        <button className="btn btn-ghost" onClick={onClose} disabled={busy}>Keep it</button>
        <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
          {busy ? 'Working...' : confirmText}
        </button>
      </div>
    </Modal>
  );
}
