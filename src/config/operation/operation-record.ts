import NAVIGATION_ROUTES from "../navigation/navigation-routes.ts";

const OPERATION_PATH = NAVIGATION_ROUTES.OPERATIONS.path;
const OPERATION_PAGE_SIZE = 10;
const OPERATION_VIEWS = Object.freeze({
    DEVICES: {
        value: "devices",
        label: "Dispositivos",
        entity: "device_operations",
        path: `${OPERATION_PATH}/devices`
    },
    FTP: { value: "ftp", label: "FTP", entity: "ftp_operations", path: `${OPERATION_PATH}/ftp` }
} as const);
const DEVICE_OPERATION_TYPES = Object.freeze({
    CREATE: "CREATE",
    UPDATE: "UPDATE",
    DELETE: "DELETE",
    WHITELIST_CREATE: "WHITELIST_CREATE",
    WHITELIST_DELETE: "WHITELIST_DELETE"
} as const);
const DEVICE_OPERATION_STATUSES = Object.freeze({
    PENDING: "PENDING",
    IN_PROGRESS: "IN_PROGRESS",
    COMPLETED: "COMPLETED",
    ROLLING_BACK: "ROLLING_BACK",
    ROLLED_BACK: "ROLLED_BACK",
    FAILED: "FAILED"
} as const);
const FTP_OPERATION_TYPES = Object.freeze({
    UPLOAD: "UPLOAD",
    COPY: "COPY",
    MOVE: "MOVE",
    DELETE: "DELETE",
    MKDIR: "MKDIR",
    RENAME: "RENAME"
} as const);
const FTP_OPERATION_STATUSES = Object.freeze({
    QUEUED: "QUEUED",
    PENDING: "PENDING",
    ROLLING_BACK: "ROLLING_BACK",
    COMPLETED: "COMPLETED",
    FAILED: "FAILED",
    CANCELLED: "CANCELLED"
} as const);
const OPERATION_LABELS = Object.freeze({
    CREATE: "Crear",
    UPDATE: "Actualizar",
    DELETE: "Eliminar",
    WHITELIST_CREATE: "Añadir a whitelist",
    WHITELIST_DELETE: "Retirar de whitelist",
    UPLOAD: "Subir",
    COPY: "Copiar",
    MOVE: "Mover",
    MKDIR: "Crear carpeta",
    RENAME: "Renombrar",
    PENDING: "Pendiente",
    IN_PROGRESS: "En curso",
    COMPLETED: "Completada",
    ROLLING_BACK: "En compensación",
    ROLLED_BACK: "Compensada / resuelta",
    FAILED: "Fallida",
    QUEUED: "En cola",
    CANCELLED: "Cancelada",
    APPLYING: "Aplicando",
    APPLIED: "Aplicado",
    RESTORING: "Restaurando",
    RESTORED: "Restaurado",
    ADD: "Añadir",
    DEL: "Retirar"
} as const);

export {
    OPERATION_PAGE_SIZE,
    OPERATION_VIEWS,
    DEVICE_OPERATION_TYPES,
    DEVICE_OPERATION_STATUSES,
    FTP_OPERATION_TYPES,
    FTP_OPERATION_STATUSES,
    OPERATION_LABELS
};
