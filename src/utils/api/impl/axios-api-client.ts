import OPERATION_API_PATH from "../../../config/operation/operation-api-path.ts";
import type {
    DeviceOperation,
    DeviceOperationsQuery,
    FtpOperation,
    FtpOperationsQuery,
    OperationPage,
    OperationPageRequest,
    PersistedOperation,
    ResolveDeviceOperationItemParams
} from "../../../types/operation/operation-record.ts";
import USER_API_PATH from "../../../config/user/user-api-path.ts";
import type {
    ChangePasswordRequest,
    CreateUserRequest,
    UpdateUserRequest,
    User,
    UserIdParams,
    UserUsernameResult
} from "../../../types/user/user.ts";
import { isAxiosError, type AxiosInstance } from "axios";
import SOCKET_API_PATH from "../../../config/socket/socket-api-path.ts";
import type { SocketSession, SocketSessionParams } from "../../../types/socket/socket-session.ts";
import type ApiClient from "../api-client.ts";
import LOG_API_PATH from "../../../config/log/log-api-path.ts";
import type {
    ListLogDatesParams,
    LogDate,
    LogDates,
    LogPage,
    ReadLogPageParams
} from "../../../types/log/log-record.ts";
import AUTH_API_PATH from "../../../config/auth/auth-api-path.ts";
import type ApiClientDependencies from "../../../types/api/api-client.ts";
import type { ApiError, ApiResponse, ApiValidationErrorDetail } from "../../../types/api/api-response.ts";
import type { CsrfToken, LoginCredentials, LoginResponse } from "../../../types/auth/session.ts";

const { SESSIONS } = SOCKET_API_PATH;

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

    listDeviceOperations(params: DeviceOperationsQuery) {
        return this.readOperationPage({ path: `${OPERATION_API_PATH}/devices`, query: params });
    }

    listFtpOperations(params: FtpOperationsQuery) {
        return this.readOperationPage({ path: `${OPERATION_API_PATH}/ftp`, query: params });
    }

    resolveDeviceOperationItem(params: ResolveDeviceOperationItemParams) {
        const { id, itemId, resolved } = params;
        return this.executeRequest(async () => {
            await this.httpClient.patch<void>(
                `${OPERATION_API_PATH}/devices/${encodeURIComponent(id)}/items/${encodeURIComponent(itemId)}`,
                { resolved }
            );
        });
    }

    listUsers() {
        return this.executeRequest(async () => {
            const { data: users, headers } = await this.httpClient.get<readonly User[]>(USER_API_PATH);
            const version = headers["data-version"];
            if (typeof version !== "string") {
                throw new Error("User list response is missing its version");
            }

            return { users, version };
        });
    }

    getUser(params: UserIdParams) {
        const { id } = params;
        return this.executeRequest(async () => {
            const { data } = await this.httpClient.get<User>(`${USER_API_PATH}/${encodeURIComponent(id)}`);
            return data;
        });
    }

    createUser(request: CreateUserRequest) {
        return this.executeRequest(async () => {
            const { data } = await this.httpClient.post<User>(USER_API_PATH, request);
            return data;
        });
    }

    updateUser(request: UpdateUserRequest) {
        return this.executeRequest(async () => {
            const { data } = await this.httpClient.patch<User | UserUsernameResult>(USER_API_PATH, request);
            return data;
        });
    }

    changeOwnPassword(request: ChangePasswordRequest) {
        return this.executeRequest(async () => {
            await this.httpClient.patch<void>(`${USER_API_PATH}/password`, request);
        });
    }

    deleteUser(params: UserIdParams) {
        const { id } = params;
        return this.executeRequest(async () => {
            const { data } = await this.httpClient.delete<UserIdParams>(`${USER_API_PATH}/${encodeURIComponent(id)}`);
            return data;
        });
    }

    listLogDates(params: ListLogDatesParams) {
        return this.executeRequest(async () => {
            const { data: dates, headers } = await this.httpClient.get<readonly LogDate[]>(LOG_API_PATH, { params });
            const dataVersion = headers["data-version"];
            if (typeof dataVersion !== "string") {
                throw new Error("Log dates response is missing its service version");
            }

            return { dates, dataVersion } satisfies LogDates;
        });
    }

    readLogPage(params: ReadLogPageParams) {
        const { service, date, page = 1, level, event, knownVersion } = params;
        return this.executeRequest(async () => {
            const { data, status, headers } = await this.httpClient.get<LogPage>(LOG_API_PATH, {
                params: { service, date, page, level, event },
                headers: knownVersion === undefined ? undefined : { "If-None-Match": knownVersion },
                validateStatus: (statusCode) => statusCode === 200 || (knownVersion !== undefined && statusCode === 304)
            });
            if (status === 304) {
                return null;
            }

            const version = headers.etag;
            const dataVersion = headers["data-version"];
            if (typeof version !== "string" || typeof dataVersion !== "string") {
                throw new Error("Log page response is missing its versions");
            }

            return { ...data, version, dataVersion };
        });
    }

    createSocketSession() {
        return this.executeRequest(async () => {
            const { data } = await this.httpClient.post<SocketSession>(SESSIONS);
            return data;
        });
    }

    refreshSocketSession(params: SocketSessionParams) {
        const { id } = params;
        return this.executeRequest(async () => {
            const { data } = await this.httpClient.post<SocketSession>(`${SESSIONS}/${encodeURIComponent(id)}/refresh`);
            return data;
        });
    }

    deleteSocketSession(params: SocketSessionParams) {
        const { id } = params;
        return this.executeRequest(async () => {
            await this.httpClient.delete<void>(`${SESSIONS}/${encodeURIComponent(id)}`);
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

    private readOperationPage(
        params: Extract<OperationPageRequest, { path: `${typeof OPERATION_API_PATH}/devices` }>
    ): Promise<ApiResponse<OperationPage<DeviceOperation>>>;
    private readOperationPage(
        params: Extract<OperationPageRequest, { path: `${typeof OPERATION_API_PATH}/ftp` }>
    ): Promise<ApiResponse<OperationPage<FtpOperation>>>;
    private readOperationPage(params: OperationPageRequest): Promise<ApiResponse<OperationPage<PersistedOperation>>> {
        const { path, query } = params;
        return this.executeRequest(async () => {
            const { data, headers } = await this.httpClient.get<Omit<OperationPage<PersistedOperation>, "version">>(
                path,
                {
                    params: query
                }
            );
            const version = headers["data-version"];
            if (typeof version !== "string") {
                throw new Error("Operation page response is missing its version");
            }

            return { ...data, version };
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
