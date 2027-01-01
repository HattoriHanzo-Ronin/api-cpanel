import { useEffect, useRef } from "react";
import type ConfirmationDialogProps from "../types/dialog/confirmation-dialog";
import "../styles/components/confirmation-dialog.css";

export default function ConfirmationDialog(props: ConfirmationDialogProps) {
    const {
        title,
        message,
        pending,
        error,
        onConfirm,
        onCancel,
        confirmLabel = "Eliminar",
        pendingLabel = "Eliminando…",
        destructive = true
    } = props;
    const dialog = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        dialog.current?.showModal();
    }, []);

    return (
        <dialog
            ref={dialog}
            className="confirmation-dialog"
            aria-labelledby="confirmation-title"
            aria-describedby="confirmation-message"
            onCancel={(event) => {
                event.preventDefault();
                if (!pending) {
                    onCancel();
                }
            }}
        >
            <h2 id="confirmation-title">{title}</h2>
            <p id="confirmation-message">{message}</p>
            {error && <p role="alert">{error}</p>}
            <div className="confirmation-dialog-actions">
                <button
                    className="confirmation-dialog-button"
                    type="button"
                    disabled={pending}
                    onClick={onCancel}
                    autoFocus
                >
                    Cancelar
                </button>
                <button
                    className="confirmation-dialog-button"
                    data-destructive={destructive}
                    type="button"
                    disabled={pending}
                    onClick={onConfirm}
                >
                    {pending ? pendingLabel : confirmLabel}
                </button>
            </div>
        </dialog>
    );
}
