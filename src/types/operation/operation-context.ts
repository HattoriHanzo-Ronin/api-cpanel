import type LogSubscription from "../../utils/log/log-subscription";
import type ApiClient from "../../utils/api/api-client";
import type AuthManager from "../../utils/auth/auth-manager";
import type { ApiResponse } from "../api/api-response";

/** Shared authentication, API requests and log notifications */
export default interface OperationContextValue {
    readonly logSubscription: LogSubscription;
    readonly authManager: AuthManager;
    readonly executeApiRequest: <T>(
        request: (apiClient: ApiClient) => Promise<ApiResponse<T>>
    ) => Promise<ApiResponse<T>>;
}
