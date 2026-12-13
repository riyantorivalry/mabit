import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import './centered-dialog.css';

export default function CenteredDialog({
  title,
  onClose,
  children,
  busy = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  busy?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    const node = dialog.current;
    const trigger = document.activeElement;
    node?.showModal();
    return () => {
      node?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="centered-dialog"
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header className="centered-dialog-header">
        <h2 id={heading}>{title}</h2>
        <button
          type="button"
          className="secondary"
          aria-label="Tutup dialog"
          disabled={busy}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </header>
      <div className="centered-dialog-body">{children}</div>
    </dialog>
  );
}
