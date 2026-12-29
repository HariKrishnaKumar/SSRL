import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Toast, ToastItem, ToastVariant } from './Toast';

interface ToastContextValue {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const MAX_TOASTS = 3;
const AUTO_DISMISS_MS = 4000;
const EXIT_ANIM_MS = 200;

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Record<string, number>>({});
  const exitTimersRef = useRef<Record<string, number>>({});

  const clearTimers = useCallback((id: string) => {
    if (timersRef.current[id]) {
      window.clearTimeout(timersRef.current[id]);
      delete timersRef.current[id];
    }
    if (exitTimersRef.current[id]) {
      window.clearTimeout(exitTimersRef.current[id]);
      delete exitTimersRef.current[id];
    }
  }, []);

  const dismiss = useCallback(
    (id: string) => {
      if (timersRef.current[id]) {
        window.clearTimeout(timersRef.current[id]);
        delete timersRef.current[id];
      }
      setToasts((prev) =>
        prev.map((t) => (t.id === id ? { ...t, leaving: true } : t))
      );
      if (exitTimersRef.current[id]) {
        window.clearTimeout(exitTimersRef.current[id]);
      }
      exitTimersRef.current[id] = window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
        delete exitTimersRef.current[id];
      }, EXIT_ANIM_MS);
    },
    []
  );

  const push = useCallback(
    (variant: ToastVariant, message: string) => {
      const text = (message || '').trim();
      if (!text) return;
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      setToasts((prev) => {
        const next: ToastItem[] = [{ id, variant, message: text }, ...prev];
        if (next.length > MAX_TOASTS) {
          const evicted = next.slice(MAX_TOASTS);
          evicted.forEach((e) => clearTimers(e.id));
          return next.slice(0, MAX_TOASTS);
        }
        return next;
      });

      // Errors stay until explicitly closed by the user
      if (variant !== 'error') {
        timersRef.current[id] = window.setTimeout(() => {
          dismiss(id);
        }, AUTO_DISMISS_MS);
      }
    },
    [clearTimers, dismiss]
  );

  useEffect(() => {
    return () => {
      Object.values(timersRef.current).forEach((t) => window.clearTimeout(t));
      Object.values(exitTimersRef.current).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      success: (msg: string) => push('success', msg),
      error: (msg: string) => push('error', msg),
      info: (msg: string) => push('info', msg),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-label="Notifications"
        className="pointer-events-none fixed z-[70] top-[64px] inset-x-3 md:inset-x-auto md:top-[72px] md:right-5 flex flex-col items-center md:items-end gap-2 print:hidden"
      >
        {toasts.map((t) => (
          <Toast key={t.id} toast={t} onClose={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
