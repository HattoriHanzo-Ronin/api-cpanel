import { create } from "axios";
import { createContext, useCallback, useContext, useEffect, useState, type PropsWithChildren } from "react";
import SOCKET_ERROR from "../config/socket/socket-error";
import type { ApiResponse } from "../types/api/api-response";
import type OperationContextValue from "../types/operation/operation-context";
import type ApiClient from "../utils/api/api-client";
import AxiosApiClient from "../utils/api/impl/axios-api-client";
import type AuthManager from "../utils/auth/auth-manager";
import CookieAuthManager from "../utils/auth/impl/cookie-auth-manager";
import type LogSubscription from "../utils/log/log-subscription";
import SocketLogSubscription from "../utils/log/impl/socket-log-subscription";
import { useAppContext } from "./app-context-provider";

const { SESSION_INVALID } = SOCKET_ERROR;
const OPERATION_CONTEXT = createContext<OperationContextValue | undefined>(undefined);

export function useOperationContext(): OperationContextValue {
    return useContext(OPERATION_CONTEXT)!;
}

export default function OperationProvider(props: PropsWithChildren) {
    const { setIsAuthenticated, setUser, setIsRestoring, setError } = useAppContext();
    const [apiClient] = useState<ApiClient>(() => new AxiosApiClient({ httpClient: create() }));
    const [authManager] = useState<AuthManager>(
        () => new CookieAuthManager({ setIsAuthenticated, setUser, apiClient })
    );
    const executeApiRequest = useCallback(
        async function executeApi<T>(
            request: (apiClient: ApiClient) => Promise<ApiResponse<T>>
        ): Promise<ApiResponse<T>> {
            const revision = authManager.getRevision();
            let result = await request(apiClient);
            if (!result.success && result.error.status === 401 && result.error.code !== SESSION_INVALID) {
                const restored = await authManager.restoreSessionResult({ requestRevision: revision });
                if (!restored.success && restored.error) {
                    return { success: false, error: restored.error };
                }

                if (restored.success) {
                    result = await request(apiClient);
                    if (!result.success && result.error.status === 401 && result.error.code !== SESSION_INVALID) {
                        authManager.clearSession();
                    }
                }
            }

            return result;
        },
        [apiClient, authManager]
    );

    const [logSubscription] = useState<LogSubscription>(
        () => new SocketLogSubscription({ executeApiRequest, createSocket: (url) => new WebSocket(url) })
    );

    useEffect(() => {
        void authManager.restoreSessionResult().then((result) => {
            if (!result.success && result.error && result.error.status !== 401) {
                setError(result.error.message);
            }

            setIsRestoring(false);
        });
    }, [authManager, setIsRestoring, setError]);

    return (
        <OPERATION_CONTEXT.Provider
            value={{
                logSubscription,
                authManager,
                executeApiRequest
            }}
        >
            {props.children}
        </OPERATION_CONTEXT.Provider>
    );
}
