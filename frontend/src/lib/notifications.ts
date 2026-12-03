import React from 'react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
  duration?: number;
}

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'primary';
}

export interface PromptOptions {
  title?: string;
  message: string;
  placeholder?: string;
  defaultValue?: string;
  confirmText?: string;
  cancelText?: string;
}

export interface AlertOptions {
  title?: string;
  message: string;
  confirmText?: string;
}

type ToastListener = (toast: ToastItem) => void;
type ConfirmHandler = (options: ConfirmOptions) => Promise<boolean>;
type PromptHandler = (options: PromptOptions) => Promise<string | null>;
type AlertHandler = (options: AlertOptions) => Promise<void>;

let toastListener: ToastListener | null = null;
let confirmHandler: ConfirmHandler | null = null;
let promptHandler: PromptHandler | null = null;
let alertHandler: AlertHandler | null = null;

export const registerToastListener = (fn: ToastListener) => {
  toastListener = fn;
};

export const registerConfirmHandler = (fn: ConfirmHandler) => {
  confirmHandler = fn;
};

export const registerPromptHandler = (fn: PromptHandler) => {
  promptHandler = fn;
};

export const registerAlertHandler = (fn: AlertHandler) => {
  alertHandler = fn;
};

// Toast emitter
export const toast = {
  success: (message: string, title?: string, duration = 4000) => {
    if (toastListener) {
      toastListener({ id: `t_${Date.now()}_${Math.random()}`, type: 'success', message, title, duration });
    } else {
      console.log('[Toast Success]:', message);
    }
  },
  error: (message: string, title?: string, duration = 5000) => {
    if (toastListener) {
      toastListener({ id: `t_${Date.now()}_${Math.random()}`, type: 'error', message, title, duration });
    } else {
      console.error('[Toast Error]:', message);
    }
  },
  warning: (message: string, title?: string, duration = 4500) => {
    if (toastListener) {
      toastListener({ id: `t_${Date.now()}_${Math.random()}`, type: 'warning', message, title, duration });
    } else {
      console.warn('[Toast Warning]:', message);
    }
  },
  info: (message: string, title?: string, duration = 4000) => {
    if (toastListener) {
      toastListener({ id: `t_${Date.now()}_${Math.random()}`, type: 'info', message, title, duration });
    } else {
      console.info('[Toast Info]:', message);
    }
  }
};

// Dialog emitter (returns Promises)
export const dialog = {
  confirm: (options: ConfirmOptions | string): Promise<boolean> => {
    const opts: ConfirmOptions = typeof options === 'string' ? { message: options } : options;
    if (confirmHandler) {
      return confirmHandler(opts);
    }
    // Fallback if provider is mounting - never call native browser popups
    console.warn('[dialog.confirm] NotificationProvider not yet mounted for:', opts.message);
    return Promise.resolve(false);
  },
  prompt: (options: PromptOptions | string): Promise<string | null> => {
    const opts: PromptOptions = typeof options === 'string' ? { message: options } : options;
    if (promptHandler) {
      return promptHandler(opts);
    }
    console.warn('[dialog.prompt] NotificationProvider not yet mounted for:', opts.message);
    return Promise.resolve(opts.defaultValue ?? null);
  },
  alert: (options: AlertOptions | string): Promise<void> => {
    const opts: AlertOptions = typeof options === 'string' ? { message: options } : options;
    if (alertHandler) {
      return alertHandler(opts);
    }
    // Fallback to toast error or info instead of browser alert
    toast.info(opts.message, opts.title);
    return Promise.resolve();
  }
};
