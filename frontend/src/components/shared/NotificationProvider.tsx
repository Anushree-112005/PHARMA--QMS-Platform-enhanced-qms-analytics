import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Info,
  X,
  HelpCircle,
  AlertCircle
} from 'lucide-react';
import {
  ToastItem,
  ConfirmOptions,
  PromptOptions,
  AlertOptions,
  registerToastListener,
  registerConfirmHandler,
  registerPromptHandler,
  registerAlertHandler
} from '../../lib/notifications';
import { ModalOverlay } from './ModalOverlay';

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Confirm state
  const [confirmDialog, setConfirmDialog] = useState<{
    options: ConfirmOptions;
    resolve: (val: boolean) => void;
  } | null>(null);

  // Prompt state
  const [promptDialog, setPromptDialog] = useState<{
    options: PromptOptions;
    value: string;
    resolve: (val: string | null) => void;
  } | null>(null);

  // Alert modal state
  const [alertDialog, setAlertDialog] = useState<{
    options: AlertOptions;
    resolve: () => void;
  } | null>(null);

  // Input ref for prompt autofocus
  const promptInputRef = useRef<HTMLInputElement>(null);

  // Register handlers
  useEffect(() => {
    registerToastListener((newToast) => {
      setToasts((prev) => [...prev, newToast]);
      if (newToast.duration && newToast.duration > 0) {
        setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== newToast.id));
        }, newToast.duration);
      }
    });

    registerConfirmHandler((options) => {
      return new Promise<boolean>((resolve) => {
        setConfirmDialog({ options, resolve });
      });
    });

    registerPromptHandler((options) => {
      return new Promise<string | null>((resolve) => {
        setPromptDialog({
          options,
          value: options.defaultValue || '',
          resolve
        });
      });
    });

    registerAlertHandler((options) => {
      return new Promise<void>((resolve) => {
        setAlertDialog({ options, resolve });
      });
    });
  }, []);

  // Autofocus prompt input
  useEffect(() => {
    if (promptDialog) {
      setTimeout(() => {
        promptInputRef.current?.focus();
        promptInputRef.current?.select();
      }, 50);
    }
  }, [promptDialog]);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <>
      {children}

      {/* Floating Toast Container */}
      <div
        className="fixed top-4 right-4 z-[9999] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none"
        aria-live="polite"
      >
        {toasts.map((t) => {
          const isSuccess = t.type === 'success';
          const isError = t.type === 'error';
          const isWarning = t.type === 'warning';
          const isInfo = t.type === 'info';

          const borderBg = isSuccess
            ? 'border-emerald-200/90 bg-white/95 text-slate-800 shadow-lg'
            : isError
            ? 'border-red-200/90 bg-white/95 text-slate-800 shadow-lg'
            : isWarning
            ? 'border-amber-200/90 bg-white/95 text-slate-800 shadow-lg'
            : 'border-blue-200/90 bg-white/95 text-slate-800 shadow-lg';

          const iconColor = isSuccess
            ? 'text-emerald-600 bg-emerald-50'
            : isError
            ? 'text-red-600 bg-red-50'
            : isWarning
            ? 'text-amber-600 bg-amber-50'
            : 'text-blue-600 bg-blue-50';

          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border backdrop-blur-md transition-all animate-in slide-in-from-top-2 duration-200 ${borderBg}`}
            >
              <div className={`p-1.5 rounded-lg shrink-0 ${iconColor}`}>
                {isSuccess && <CheckCircle2 className="w-4 h-4" />}
                {isError && <XCircle className="w-4 h-4" />}
                {isWarning && <AlertTriangle className="w-4 h-4" />}
                {isInfo && <Info className="w-4 h-4" />}
              </div>

              <div className="flex-1 min-w-0 pt-0.5">
                {t.title && (
                  <h4 className="text-xs font-bold text-slate-900 leading-tight mb-0.5">
                    {t.title}
                  </h4>
                )}
                <p className="text-xs text-slate-600 font-medium leading-relaxed break-words">
                  {t.message}
                </p>
              </div>

              <button
                onClick={() => removeToast(t.id)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0 -mr-1 -mt-1"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* In-App Confirmation Dialog Modal */}
      {confirmDialog && (
        <ModalOverlay
          zIndex={9990}
          label={confirmDialog.options.title || 'Confirm Action'}
          onClose={() => {
            confirmDialog.resolve(false);
            setConfirmDialog(null);
          }}
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5">
              <div className="flex items-start gap-3.5">
                <div
                  className={`p-2.5 rounded-xl shrink-0 ${
                    confirmDialog.options.variant === 'danger'
                      ? 'bg-red-50 text-red-600 border border-red-100'
                      : confirmDialog.options.variant === 'warning'
                      ? 'bg-amber-50 text-amber-600 border border-amber-100'
                      : 'bg-blue-50 text-blue-600 border border-blue-100'
                  }`}
                >
                  {confirmDialog.options.variant === 'danger' ? (
                    <AlertTriangle className="w-5 h-5" />
                  ) : (
                    <HelpCircle className="w-5 h-5" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">
                    {confirmDialog.options.title || 'Confirmation Required'}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    {confirmDialog.options.message}
                  </p>
                </div>

                <button
                  onClick={() => {
                    confirmDialog.resolve(false);
                    setConfirmDialog(null);
                  }}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-end gap-2.5 mt-6 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    confirmDialog.resolve(false);
                    setConfirmDialog(null);
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-all cursor-pointer shadow-2xs"
                >
                  {confirmDialog.options.cancelText || 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    confirmDialog.resolve(true);
                    setConfirmDialog(null);
                  }}
                  className={`px-4 py-2 text-xs font-bold text-white rounded-xl transition-all cursor-pointer shadow-sm ${
                    confirmDialog.options.variant === 'danger'
                      ? 'bg-red-600 hover:bg-red-700 active:bg-red-800'
                      : confirmDialog.options.variant === 'warning'
                      ? 'bg-amber-600 hover:bg-amber-700 active:bg-amber-800'
                      : 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800'
                  }`}
                >
                  {confirmDialog.options.confirmText || 'Confirm'}
                </button>
              </div>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* In-App Alert Modal */}
      {alertDialog && (
        <ModalOverlay
          zIndex={9990}
          label={alertDialog.options.title || 'Notification'}
          onClose={() => {
            alertDialog.resolve();
            setAlertDialog(null);
          }}
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5">
              <div className="flex items-start gap-3.5">
                <div className="p-2.5 rounded-xl shrink-0 bg-blue-50 text-blue-600 border border-blue-100">
                  <Info className="w-5 h-5" />
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">
                    {alertDialog.options.title || 'Notice'}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    {alertDialog.options.message}
                  </p>
                </div>

                <button
                  onClick={() => {
                    alertDialog.resolve();
                    setAlertDialog(null);
                  }}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-end gap-2 mt-6 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    alertDialog.resolve();
                    setAlertDialog(null);
                  }}
                  className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-all cursor-pointer shadow-sm"
                >
                  {alertDialog.options.confirmText || 'Got it'}
                </button>
              </div>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* In-App Prompt Dialog Modal */}
      {promptDialog && (
        <ModalOverlay
          zIndex={9990}
          label={promptDialog.options.title || 'Input Required'}
          onClose={() => {
            promptDialog.resolve(null);
            setPromptDialog(null);
          }}
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                promptDialog.resolve(promptDialog.value);
                setPromptDialog(null);
              }}
              className="p-5"
            >
              <div className="flex items-start gap-3.5 mb-3.5">
                <div className="p-2.5 rounded-xl shrink-0 bg-blue-50 text-blue-600 border border-blue-100">
                  <HelpCircle className="w-5 h-5" />
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-slate-900">
                    {promptDialog.options.title || 'Input Required'}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    {promptDialog.options.message}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    promptDialog.resolve(null);
                    setPromptDialog(null);
                  }}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-2">
                <input
                  ref={promptInputRef}
                  type="text"
                  value={promptDialog.value}
                  onChange={(e) =>
                    setPromptDialog((prev) =>
                      prev ? { ...prev, value: e.target.value } : null
                    )
                  }
                  placeholder={promptDialog.options.placeholder || 'Enter value...'}
                  className="w-full text-xs px-3.5 py-2.5 border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-medium text-slate-800"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 mt-5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    promptDialog.resolve(null);
                    setPromptDialog(null);
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-all cursor-pointer shadow-2xs"
                >
                  {promptDialog.options.cancelText || 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-all cursor-pointer shadow-sm"
                >
                  {promptDialog.options.confirmText || 'Submit'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </>
  );
};

