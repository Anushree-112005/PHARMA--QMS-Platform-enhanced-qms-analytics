import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

// Render outside app containers: transforms and overflow must never clip a backdrop.
export function ModalOverlay({ children, label, onClose, zIndex = 1000 }: {
  children: React.ReactNode;
  label: string;
  onClose: () => void;
  zIndex?: number;
}) {
  const overlay = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    overlay.current?.focus();

    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close.current();
      }
      if (event.key !== 'Tab') return;
      const elements = Array.from(overlay.current?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]'
      ) || []).filter(element => element.getClientRects().length > 0);
      const first = elements[0], last = elements[elements.length - 1];
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === overlay.current)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === overlay.current)) {
        event.preventDefault(); first.focus();
      }
    };

    const preventBackgroundScroll = (event: WheelEvent | TouchEvent) => {
      if (event.target === overlay.current) event.preventDefault();
    };

    const node = overlay.current;
    node?.addEventListener('keydown', keydown);
    node?.addEventListener('wheel', preventBackgroundScroll, { passive: false });
    node?.addEventListener('touchmove', preventBackgroundScroll, { passive: false });

    return () => {
      document.body.style.overflow = previousOverflow;
      node?.removeEventListener('keydown', keydown);
      node?.removeEventListener('wheel', preventBackgroundScroll);
      node?.removeEventListener('touchmove', preventBackgroundScroll);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  return createPortal(
    <div
      ref={overlay}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
      data-modal-overlay="true"
      onClick={(e) => {
        if (e.target === overlay.current) {
          close.current();
        }
      }}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: zIndex,
        background: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(4px)',
        WebkitBackdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        overflowY: 'auto',
        overscrollBehavior: 'contain',
        outline: 'none'
      }}
    >
      {children}
    </div>,
    document.body
  );
}
