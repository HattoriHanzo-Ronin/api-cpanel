import type ApiClient from "../../utils/api/api-client";
import type AuthManager from "../../utils/auth/auth-manager";
import type { ApiResponse } from "../api/api-response";
import type { ListLogDatesParams, ReadLogPageParams, VersionedLogPage } from "../log/log-record";

/** Shared authentication, API requests and local log operations */
export default interface OperationContextValue {
    readonly listLogDates: (params: ListLogDatesParams) => Promise<string[]>;
    readonly readLogPage: (params: ReadLogPageParams) => Promise<VersionedLogPage | null>;
    readonly authManager: AuthManager;
    readonly executeApiRequest: <T>(
        request: (apiClient: ApiClient) => Promise<ApiResponse<T>>
    ) => Promise<ApiResponse<T>>;
}
