export default interface ConfirmationDialogProps {
    readonly title: string;
    readonly message: string;
    readonly pending: boolean;
    readonly error: string | null;
    readonly onConfirm: () => void;
    readonly onCancel: () => void;
}
