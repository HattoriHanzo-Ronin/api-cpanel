import type {
    DeviceOperation,
    DeviceOperationsQuery,
    FtpOperation,
    FtpOperationsQuery,
    OperationPage,
    ResolveDeviceOperationItemParams
} from "../../types/operation/operation-record";
import type { ApiResponse } from "../../types/api/api-response";
import type { LoginCredentials, LoginResponse } from "../../types/auth/session";
import type { ListLogDatesParams, LogDates, ReadLogPageParams, VersionedLogPage } from "../../types/log/log-record";
import type { SocketSession, SocketSessionParams } from "../../types/socket/socket-session";
import type {
    ChangePasswordRequest,
    CreateUserRequest,
    UpdateUserRequest,
    User,
    UserIdParams,
    UserList,
    UserUsernameResult
} from "../../types/user/user";

/**
 * Authenticated API operations
 *
 * @author HattoriHanzo-Ronin
 */
export default interface ApiClient {
    /**
     * Returns persisted device operations and their items
     *
     * @param params.page Page number starting at one
     * @param params.pageSize Operations per page, from one to one hundred
     * @param params.deviceId Affected device identifier
     * @param params.routerId Router present in the operation items
     * @param params.type Exact operation type
     * @param params.status Exact global operation status
     * @returns Page and opaque dataset version
     */
    listDeviceOperations(params: DeviceOperationsQuery): Promise<ApiResponse<OperationPage<DeviceOperation>>>;

    /**
     * Returns persisted FTP operations and their items
     *
     * @param params.page Page number starting at one
     * @param params.pageSize Operations per page, from one to one hundred
     * @param params.userId Owner identifier
     * @param params.parentId Direct parent operation identifier
     * @param params.type Exact persisted operation type
     * @param params.status Exact global operation status
     * @returns Page and opaque dataset version
     */
    listFtpOperations(params: FtpOperationsQuery): Promise<ApiResponse<OperationPage<FtpOperation>>>;

    /**
     * Updates the resolution acknowledgement of a device action
     *
     * @param params.id Operation identifier
     * @param params.itemId Action identifier
     * @param params.resolved Whether manual resolution is acknowledged
     * @returns Resolution outcome without a response body
     */
    resolveDeviceOperationItem(params: ResolveDeviceOperationItemParams): Promise<ApiResponse<void>>;

    /**
     * Returns users visible to the authenticated administrator
     *
     * @returns Authorized users and their opaque version
     */
    listUsers(): Promise<ApiResponse<UserList>>;

    /**
     * Returns an authorized user by identifier
     *
     * @param params.id User identifier
     * @returns User details with the permitted ACL visibility
     */
    getUser(params: UserIdParams): Promise<ApiResponse<User>>;

    /**
     * Creates a user with explicit or inherited permissions
     *
     * @param request.username Username
     * @param request.password Initial password
     * @param request.active Account status
     * @param request.roles Complete roles for superadministrator creation
     * @param request.scope Administration scope when ADMIN is selected
     * @returns Created user
     */
    createUser(request: CreateUserRequest): Promise<ApiResponse<User>>;

    /**
     * Updates only the supplied user fields
     *
     * @param request.id User identifier
     * @param request.username Updated username
     * @param request.password Password for another account
     * @param request.active Updated status for another account
     * @param request.roles Complete desired role set
     * @param request.scope Complete desired administration scope
     * @returns Updated user or the reduced own-username response
     */
    updateUser(request: UpdateUserRequest): Promise<ApiResponse<User | UserUsernameResult>>;

    /**
     * Changes the authenticated user's password
     *
     * @param request.currentPassword Current password
     * @param request.newPassword New password
     * @returns Password change outcome without a response body
     */
    changeOwnPassword(request: ChangePasswordRequest): Promise<ApiResponse<void>>;

    /**
     * Deletes an authorized user
     *
     * @param params.id User identifier
     * @returns Deleted user identifier
     */
    deleteUser(params: UserIdParams): Promise<ApiResponse<UserIdParams>>;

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
