import { isAxiosError, type AxiosInstance } from "axios";
import type ApiClient from "../api-client.ts";
import AUTH_API_PATH from "../../../config/auth/auth-api-path.ts";
import type ApiClientDependencies from "../../../types/api/api-client.ts";
import type { ApiError, ApiResponse, ApiValidationErrorDetail } from "../../../types/api/api-response.ts";
import type { CsrfToken, LoginCredentials, LoginResponse } from "../../../types/auth/session.ts";

/**
 * API client
 *
 * @author HattoriHanzo-Ronin
 */
export default class AxiosApiClient implements ApiClient {
    private static readonly AUTH_REQUEST_TIMEOUT_MS = 10000;
    private readonly httpClient: ApiClientDependencies<AxiosInstance>["httpClient"];
    private csrfRequest: Promise<CsrfToken> | undefined;

    constructor(dependencies: ApiClientDependencies<AxiosInstance>) {
        const { httpClient } = dependencies;
        this.httpClient = httpClient;
        httpClient.defaults.withCredentials = true;
        httpClient.defaults.headers.common.Accept = "application/json";
        httpClient.interceptors.request.use(async (config) => {
            const method = config.method?.toUpperCase() ?? "GET";
            if (method !== "GET" && method !== "HEAD") {
                const { token, headerName } = await this.getCsrf();
                config.headers.set(headerName, token);
            }

            return config;
        });
    }

    login(credentials: LoginCredentials) {
        return this.executeRequest(async () => {
            const { data } = await this.httpClient.post<LoginResponse>(AUTH_API_PATH, credentials, {
                timeout: AxiosApiClient.AUTH_REQUEST_TIMEOUT_MS
            });
            return data;
        });
    }

    refreshToken() {
        return this.executeRequest(async () => {
            const { data } = await this.httpClient.post<LoginResponse>(`${AUTH_API_PATH}/refresh`, undefined, {
                timeout: AxiosApiClient.AUTH_REQUEST_TIMEOUT_MS
            });
            return data;
        });
    }

    logout() {
        return this.executeRequest(async () => {
            await this.httpClient.delete<void>(AUTH_API_PATH);
            this.csrfRequest = undefined;
        });
    }

    private getCsrf(): Promise<CsrfToken> {
        this.csrfRequest ??= this.httpClient
            .get<CsrfToken>(`${AUTH_API_PATH}/csrf`, { timeout: AxiosApiClient.AUTH_REQUEST_TIMEOUT_MS })
            .then(({ data }) => data)
            .catch((error: unknown) => {
                this.csrfRequest = undefined;
                throw error;
            });
        return this.csrfRequest;
    }

    private async executeRequest<T>(request: () => Promise<T>): Promise<ApiResponse<T>> {
        try {
            return { success: true, data: await request() };
        } catch (failure) {
            if (isAxiosError<unknown>(failure)) {
                const { response } = failure;
                if (response) {
                    const { data, status } = response;
                    const error = this.readApiError(data) ?? {
                        code: "HTTP_ERROR",
                        message: "No se pudo completar la petición."
                    };
                    return { success: false, error: { ...error, status } };
                }

                return { success: false, error: { code: "NETWORK_ERROR", message: "No se pudo conectar con la API." } };
            }

            return {
                success: false,
                error: { code: "INVALID_RESPONSE", message: "La respuesta de la API no es válida." }
            };
        }
    }

    private readApiError(body: unknown): ApiError | undefined {
        let value = body;
        if (typeof value === "string") {
            try {
                value = JSON.parse(value);
            } catch {
                return undefined;
            }
        }

        if (value === null || typeof value !== "object") {
            return undefined;
        }

        let message: string | undefined;
        if ("message" in value && typeof value.message === "string") {
            message = value.message;
        }

        if ("error" in value && typeof value.error === "string") {
            message ??= value.error;
        }

        if (message === undefined) {
            return undefined;
        }

        const code = "code" in value && typeof value.code === "string" ? value.code : "HTTP_ERROR";
        const details = "details" in value ? value.details : undefined;
        if (Array.isArray(details)) {
            return { code, message, details: details.filter(this.isValidationErrorDetail) };
        }

        return this.isValidationErrorDetail(details) ? { code, message, details } : { code, message };
    }

    private isValidationErrorDetail(value: unknown): value is ApiValidationErrorDetail {
        return (
            value !== null &&
            typeof value === "object" &&
            "message" in value &&
            typeof value.message === "string" &&
            (!("field" in value) || value.field === undefined || typeof value.field === "string")
        );
    }
}
