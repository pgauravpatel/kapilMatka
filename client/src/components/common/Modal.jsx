import { useLayoutEffect, useState } from 'react';
import './Modal.css';

export default function Modal({ open, title, onClose, children, variant, className = '' }) {
  const isDrawer = variant === 'drawer';
  const [mounted, setMounted] = useState(open);
  const [entered, setEntered] = useState(false);
  const [headerBottom, setHeaderBottom] = useState(0);

  useLayoutEffect(() => {
    if (!isDrawer) return undefined;
    if (open) {
      const frame = requestAnimationFrame(() => setEntered(true));
      return () => cancelAnimationFrame(frame);
    }

    if (!mounted) return undefined;
    const timeout = window.setTimeout(() => {
      setMounted(false);
      setEntered(false);
    }, 320);
    return () => window.clearTimeout(timeout);
  }, [isDrawer, open, mounted]);

  useLayoutEffect(() => {
    if (!isDrawer || !open) return undefined;
    const header = document.querySelector('.nav-band, .site-header');
    const updateHeaderBottom = () => {
      setHeaderBottom(header?.getBoundingClientRect().bottom ?? 0);
    };

    updateHeaderBottom();
    window.addEventListener('resize', updateHeaderBottom);
    const observer = header ? new ResizeObserver(updateHeaderBottom) : null;
    if (header) observer.observe(header);

    return () => {
      window.removeEventListener('resize', updateHeaderBottom);
      observer?.disconnect();
    };
  }, [isDrawer, open]);

  if (isDrawer ? (!open && !mounted) : !open) return null;

  return (
    <div
      className={`modal-backdrop${isDrawer ? ` modal-backdrop--drawer${open && entered ? ' is-visible' : ''}` : ''}`}
      onMouseDown={onClose}
      style={isDrawer ? { '--drawer-top': `${headerBottom}px` } : undefined}
    >
      <div
        aria-labelledby="modal-title"
        aria-modal="true"
        className={`modal${isDrawer ? ' modal--drawer' : ''}${className ? ` ${className}` : ''}`}
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="modal-head">
          <h3 id="modal-title">{title}</h3>
          <button aria-label="Close dialog" onClick={onClose} type="button">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}
