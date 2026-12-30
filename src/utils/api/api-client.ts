import type { ApiResponse } from "../../types/api/api-response";
import type { LoginCredentials, LoginResponse } from "../../types/auth/session";
import type { ListLogDatesParams, LogDates, ReadLogPageParams, VersionedLogPage } from "../../types/log/log-record";
import type { SocketSession, SocketSessionParams } from "../../types/socket/socket-session";

/**
 * Authenticated API operations
 *
 * @author HattoriHanzo-Ronin
 */
export default interface ApiClient {
    /**
     * Returns available UTC dates and their events for a logging service
     *
     * @param params.service Logging service
     * @returns Daily event catalog and the opaque service version
     */
    listLogDates(params: ListLogDatesParams): Promise<ApiResponse<LogDates>>;

    /**
     * Returns a filtered page of log records
     *
     * @param params.service Logging service
     * @param params.date UTC log date
     * @param params.page Page number starting at one
     * @param params.level Exact level to include
     * @param params.event Exact case-sensitive event to include
     * @param params.knownVersion ETag previously returned for this exact query, including quotes
     * @returns Page and versions, or null when unchanged
     */
    readLogPage(params: ReadLogPageParams): Promise<ApiResponse<VersionedLogPage | null>>;

    /**
     * Creates an authenticated notification session
     *
     * @returns Session identifier and expiration
     */
    createSocketSession(): Promise<ApiResponse<SocketSession>>;

    /**
     * Renews a notification session
     *
     * @param params.id Session identifier
     * @returns Updated session expiration
     */
    refreshSocketSession(params: SocketSessionParams): Promise<ApiResponse<SocketSession>>;

    /**
     * Deletes a notification session
     *
     * @param params.id Session identifier
     * @returns Deletion outcome
     */
    deleteSocketSession(params: SocketSessionParams): Promise<ApiResponse<void>>;

    /**
     * Authenticates a user with credentials
     *
     * @param credentials.username Username
     * @param credentials.password Password
     * @returns Login response
     */
    login(credentials: LoginCredentials): Promise<ApiResponse<LoginResponse>>;

    /**
     * Renews the cookie session
     *
     * @returns Renewed session
     */
    refreshToken(): Promise<ApiResponse<LoginResponse>>;

    /**
     * Closes the cookie session
     *
     * @returns Logout outcome
     */
    logout(): Promise<ApiResponse<void>>;
}
