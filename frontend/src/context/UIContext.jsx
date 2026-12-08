import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import Button from '../components/common/Button.jsx';

const UIContext = createContext(null);

let nextId = 1;

export function UIProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const resolverRef = useRef(null);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((tone, message, title) => {
    if (!message) return;
    const id = nextId++;
    setToasts((prev) => [...prev.slice(-4), { id, tone, message: String(message), title }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const toast = useMemo(
    () => ({
      success: (msg, title) => pushToast('success', msg, title),
      error: (msg, title) => pushToast('error', msg, title),
      warn: (msg, title) => pushToast('warn', msg, title),
      info: (msg, title) => pushToast('info', msg, title),
    }),
    [pushToast]
  );

  const confirm = useCallback((opts) => {
    const config = typeof opts === 'string' ? { message: opts } : (opts || {});
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setConfirmState({
        title: config.title || 'Please confirm',
        message: config.message || 'Are you sure you want to continue?',
        details: Array.isArray(config.details) ? config.details : [],
        confirmText: config.confirmText || 'Confirm',
        cancelText: config.cancelText || 'Cancel',
        tone: config.tone || 'primary', // 'primary' | 'danger' | 'warn'
      });
    });
  }, []);

  const finishConfirm = useCallback((result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setConfirmState(null);
    if (resolve) resolve(result);
  }, []);

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <UIContext.Provider value={value}>
      {children}

      {/* Floating Toast Stack */}
      {toasts.length > 0 && (
        <div className="toast-stack" role="region" aria-live="polite" aria-label="Notifications">
          {toasts.map((t) => {
            const Icon =
              t.tone === 'success' ? CheckCircle2 :
              t.tone === 'error' ? AlertCircle :
              t.tone === 'warn' ? AlertTriangle : Info;
            return (
              <div key={t.id} className={`toast-item toast-${t.tone}`}>
                <Icon size={20} className="toast-icon" aria-hidden="true" />
                <div className="toast-body">
                  {t.title && <strong className="toast-title">{t.title}</strong>}
                  <span>{t.message}</span>
                </div>
                <button
                  type="button"
                  className="toast-close"
                  onClick={() => dismissToast(t.id)}
                  aria-label="Close notification"
                >
                  <X size={16} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Custom Confirm Modal (replaces native window.confirm everywhere) */}
      {confirmState && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 1200 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) finishConfirm(false);
          }}
        >
          <div className="form-card modal-card confirm-modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
            <button
              type="button"
              className="modal-close"
              onClick={() => finishConfirm(false)}
              aria-label="Close dialog"
            >
              <X size={20} />
            </button>

            <div className="modal-title">
              <div
                className="modal-icon"
                style={{
                  background: confirmState.tone === 'danger' ? 'var(--danger-bg)' : confirmState.tone === 'warn' ? 'var(--warn-bg)' : 'var(--aqua)',
                  color: confirmState.tone === 'danger' ? 'var(--danger)' : confirmState.tone === 'warn' ? 'var(--warn)' : 'var(--teal-strong)',
                }}
              >
                {confirmState.tone === 'danger' || confirmState.tone === 'warn' ? <AlertTriangle size={20} /> : <Info size={20} />}
              </div>
              <h3 id="confirm-title">{confirmState.title}</h3>
            </div>

            <p style={{ margin: '0.75rem 0 1rem', color: 'var(--ink)', lineHeight: 1.55, fontSize: '0.96rem' }}>
              {confirmState.message}
            </p>

            {confirmState.details.length > 0 && (
              <ul className="confirm-bullets">
                {confirmState.details.map((d, idx) => <li key={idx}>{d}</li>)}
              </ul>
            )}

            <div className="btn-row" style={{ justifyContent: 'flex-end', marginTop: '1.25rem' }}>
              <Button type="button" variant="secondary" size="sm" onClick={() => finishConfirm(false)}>
                {confirmState.cancelText}
              </Button>
              <Button
                type="button"
                variant={confirmState.tone === 'danger' ? 'danger' : 'primary'}
                size="sm"
                onClick={() => finishConfirm(true)}
              >
                {confirmState.confirmText}
              </Button>
            </div>
          </div>
        </div>
      )}
    </UIContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error('useToast must be used within UIProvider');
  return ctx.toast;
}

export function useConfirm() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error('useConfirm must be used within UIProvider');
  return ctx.confirm;
}
