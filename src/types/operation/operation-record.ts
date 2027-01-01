import type OPERATION_API_PATH from "../../config/operation/operation-api-path";
import type {
    DEVICE_OPERATION_TYPES,
    DEVICE_OPERATION_STATUSES,
    FTP_OPERATION_TYPES,
    FTP_OPERATION_STATUSES,
    OPERATION_VIEWS
} from "../../config/operation/operation-record";

export type DeviceOperationType = (typeof DEVICE_OPERATION_TYPES)[keyof typeof DEVICE_OPERATION_TYPES];
export type DeviceOperationStatus = (typeof DEVICE_OPERATION_STATUSES)[keyof typeof DEVICE_OPERATION_STATUSES];
export type FtpOperationType = (typeof FTP_OPERATION_TYPES)[keyof typeof FTP_OPERATION_TYPES];
export type FtpOperationStatus = (typeof FTP_OPERATION_STATUSES)[keyof typeof FTP_OPERATION_STATUSES];
export type OperationView = (typeof OPERATION_VIEWS)[keyof typeof OPERATION_VIEWS]["value"];
export type OperationEntity = (typeof OPERATION_VIEWS)[keyof typeof OPERATION_VIEWS]["entity"];

export interface OperationPagination {
    readonly page?: number;
    readonly pageSize?: number;
}

/** Persisted operations page with its opaque dataset version */
export interface OperationPage<Record> {
    readonly page: number;
    readonly pageSize: number;
    readonly data: readonly Record[];
    readonly hasMore: boolean;
    readonly version: string;
}

export interface DeviceOperationsQuery extends OperationPagination {
    readonly deviceId?: string;
    readonly routerId?: string;
    readonly type?: DeviceOperationType;
    readonly status?: DeviceOperationStatus;
}

export interface FtpOperationsQuery extends OperationPagination {
    readonly userId?: string;
    readonly parentId?: string;
    readonly type?: FtpOperationType;
    readonly status?: FtpOperationStatus;
}

export interface DeviceOperationItem {
    readonly id: string;
    readonly router_id: string;
    readonly ctype: "LAN" | "WIFI" | "WAN";
    readonly action: "ADD" | "DEL" | null;
    readonly key: string | null;
    readonly position: number;
    readonly status: DeviceOperationStatus;
    readonly old_mac?: string;
    readonly new_mac?: string;
}

export interface DeviceOperation {
    readonly id: string;
    readonly device_id: string;
    readonly type: DeviceOperationType;
    readonly status: DeviceOperationStatus;
    readonly created_at: string;
    readonly items: readonly DeviceOperationItem[];
}

export interface FtpOperationItem {
    readonly id: string;
    readonly operation_id: string;
    readonly source_path: string | null;
    readonly destination_path: string | null;
    readonly status: "PENDING" | "APPLYING" | "APPLIED" | "RESTORING" | "RESTORED";
}

export interface FtpOperation {
    readonly id: string;
    readonly parent_id: string | null;
    readonly user_id: string;
    readonly queue_position: number | null;
    readonly type: FtpOperationType;
    readonly status: FtpOperationStatus;
    readonly created_at: string;
    readonly items: readonly FtpOperationItem[];
}

export interface ResolveDeviceOperationItemParams {
    readonly id: string;
    readonly itemId: string;
    readonly resolved: boolean;
}

export type PersistedOperation = DeviceOperation | FtpOperation;

export type OperationPageRequest =
    | { readonly path: `${typeof OPERATION_API_PATH}/devices`; readonly query: DeviceOperationsQuery }
    | { readonly path: `${typeof OPERATION_API_PATH}/ftp`; readonly query: FtpOperationsQuery };
