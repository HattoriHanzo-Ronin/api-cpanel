import { create } from "axios";
import { createContext, useCallback, useContext, useEffect, useState, type PropsWithChildren } from "react";
import type { ApiResponse } from "../types/api/api-response";
import type OperationContextValue from "../types/operation/operation-context";
import type ApiClient from "../utils/api/api-client";
import AxiosApiClient from "../utils/api/impl/axios-api-client";
import type AuthManager from "../utils/auth/auth-manager";
import CookieAuthManager from "../utils/auth/impl/cookie-auth-manager";
import LogClient from "../utils/log/log-client";
import { useAppContext } from "./app-context-provider";

const OPERATION_CONTEXT = createContext<OperationContextValue | undefined>(undefined);

export function useOperationContext(): OperationContextValue {
    return useContext(OPERATION_CONTEXT)!;
}

export default function OperationProvider(props: PropsWithChildren) {
    const { setIsAuthenticated, setUser, setIsRestoring, setError } = useAppContext();
    const [logClient] = useState<LogClient>(() => new LogClient());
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
            if (!result.success && result.error.status === 401) {
                const restored = await authManager.restoreSessionResult({ requestRevision: revision });
                if (!restored.success && restored.error) {
                    return { success: false, error: restored.error };
                }

                if (restored.success) {
                    result = await request(apiClient);
                    if (!result.success && result.error.status === 401) {
                        authManager.clearSession();
                    }
                }
            }

            return result;
        },
        [apiClient, authManager]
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
                authManager,
                executeApiRequest,
                listLogDates: logClient.listLogDates,
                readLogPage: logClient.readLogPage
            }}
        >
            {props.children}
        </OPERATION_CONTEXT.Provider>
    );
}
