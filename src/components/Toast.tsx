import React from 'react';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  message: string;
  leaving?: boolean;
}

interface ToastProps {
  toast: ToastItem;
  onClose: (id: string) => void;
}

const VARIANT_STYLES: Record<
  ToastVariant,
  { container: string; iconColor: string; icon: string; role: 'status' | 'alert' }
> = {
  success: {
    container:
      'border-success/70 bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface',
    iconColor: 'text-success',
    icon: 'check_circle',
    role: 'status',
  },
  error: {
    container:
      'border-error/75 bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface',
    iconColor: 'text-error',
    icon: 'cancel',
    role: 'alert',
  },
  info: {
    container:
      'border-primary/70 bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface',
    iconColor: 'text-primary',
    icon: 'info',
    role: 'status',
  },
};

export const Toast: React.FC<ToastProps> = ({ toast, onClose }) => {
  const style = VARIANT_STYLES[toast.variant];
  const barColor =
    toast.variant === 'success'
      ? 'bg-success'
      : toast.variant === 'error'
      ? 'bg-error'
      : 'bg-primary';

  return (
    <div
      role={style.role}
      aria-live={toast.variant === 'error' ? 'assertive' : 'polite'}
      className={`pointer-events-auto relative overflow-hidden w-full max-w-sm rounded-xl border shadow-lg flex items-start gap-gutter-sm pl-4 pr-2 py-3 ${style.container} ${
        toast.leaving ? 'ssrl-toast-exit' : 'ssrl-toast-enter'
      }`}
    >
      <span aria-hidden="true" className={`absolute left-0 top-0 bottom-0 w-1 ${barColor}`} />
      <span
        className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 ${style.iconColor}`}
        aria-hidden="true"
      >
        {style.icon}
      </span>
      <p className="flex-1 min-w-0 font-body text-body-sm leading-snug break-words pt-0.5">
        {toast.message}
      </p>
      <button
        type="button"
        aria-label="Close notification"
        onClick={() => onClose(toast.id)}
        className="min-h-[32px] min-w-[32px] -my-1 rounded-lg inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container shrink-0 transition-colors duration-150"
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          close
        </span>
      </button>
    </div>
  );
};
