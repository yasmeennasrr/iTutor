"use client";

import { useEffect, useRef } from "react";
import { Ban, RotateCcw } from "lucide-react";

type Props = {
  name: string;
  suspended: boolean;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function AdminAccountConfirmation({ name, suspended, busy, onCancel, onConfirm }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement as HTMLElement | null;
    element?.showModal();
    return () => {
      element?.close();
      previous?.focus();
    };
  }, []);

  return (
    <dialog ref={dialog} className="admin-account-confirm-dialog" aria-labelledby="account-confirm-title" aria-describedby="account-confirm-description"
      onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }}>
      <div className={`admin-account-confirm-icon ${suspended ? "is-reactivate" : ""}`} aria-hidden="true">
        {suspended ? <RotateCcw size={24} /> : <Ban size={24} />}
      </div>
      <h2 id="account-confirm-title">{suspended ? "Reactivate account?" : "Ban account?"}</h2>
      <p id="account-confirm-description">{suspended
        ? `${name} will be able to sign in again.`
        : `${name} will lose access to iLearn. You can reactivate the account later.`}</p>
      <div className="admin-account-confirm-actions">
        <button type="button" className="admin-account-confirm-cancel" onClick={onCancel} disabled={busy} autoFocus>Cancel</button>
        <button type="button" className={`admin-account-confirm-submit ${suspended ? "is-reactivate" : ""}`} onClick={onConfirm} disabled={busy}>
          {busy ? "Please wait…" : suspended ? "Reactivate account" : "Ban account"}
        </button>
      </div>
    </dialog>
  );
}
