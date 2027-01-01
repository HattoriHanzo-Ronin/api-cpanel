import type ResourceSubscription from "../../utils/socket/resource-subscription";
import type ApiClient from "../../utils/api/api-client";
import type AuthManager from "../../utils/auth/auth-manager";
import type { ApiResponse } from "../api/api-response";

/** Shared authentication, API requests and resource notifications */
export default interface OperationContextValue {
    readonly logSubscription: ResourceSubscription;
    readonly operationSubscription: ResourceSubscription;
    readonly userSubscription: ResourceSubscription;
    readonly authManager: AuthManager;
    readonly executeApiRequest: <T>(
        request: (apiClient: ApiClient) => Promise<ApiResponse<T>>
    ) => Promise<ApiResponse<T>>;
}
