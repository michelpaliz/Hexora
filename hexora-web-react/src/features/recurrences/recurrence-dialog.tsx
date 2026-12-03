import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import "./recurrence-wizard.css";

export function RecurrenceDialog({
  children,
  label,
  onClose,
  busy,
}: {
  children: ReactNode;
  label: string;
  onClose: () => void;
  busy: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      className="recurrence-dialog"
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      {children}
    </dialog>,
    document.body,
  );
}
