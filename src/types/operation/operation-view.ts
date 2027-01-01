import type { SessionUser } from "../auth/session";
import type { ApiError } from "../api/api-response";
import type {
    DeviceOperation,
    DeviceOperationItem,
    DeviceOperationsQuery,
    FtpOperationsQuery,
    PersistedOperation,
    OperationView
} from "./operation-record";

export interface OperationFilters {
    readonly firstId: string;
    readonly secondId: string;
    readonly type: string;
    readonly status: string;
}

export type OperationSelection =
    | { readonly view: "devices"; readonly params: DeviceOperationsQuery }
    | { readonly view: "ftp"; readonly params: FtpOperationsQuery };

export interface OperationQueryParams {
    readonly view: OperationView;
    readonly filters: OperationFilters;
    readonly page?: number;
    readonly pageSize: number;
}

export interface DeviceResolution {
    readonly operation: DeviceOperation;
    readonly item: DeviceOperationItem;
}

export interface DeviceResolutionParams extends DeviceResolution {
    readonly sessionUser: SessionUser | null;
}

export interface OperationEntryProps {
    readonly record: PersistedOperation;
    readonly sessionUser: SessionUser | null;
    readonly onResolve: (selection: DeviceResolution) => void;
}

export interface OperationErrorProps {
    readonly error: ApiError;
}

export interface OperationPageSelection {
    readonly selection: OperationSelection;
    readonly page: number;
}

export interface OperationsPageProps {
    readonly view?: OperationView;
}
