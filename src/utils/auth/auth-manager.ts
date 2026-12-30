import type { ApiResponse } from "../../types/api/api-response";
import type {
    LoginCredentials,
    LoginResult,
    SessionRestoreParams,
    SessionRestoreResult
} from "../../types/auth/session";

/**
 * Authentication state and session lifecycle
 *
 * @author HattoriHanzo-Ronin
 */
export default interface AuthManager {
    /**
     * Authenticates a user with credentials
     *
     * @param credentials.username Username
     * @param credentials.password Password
     * @returns Login outcome
     */
    login(credentials: LoginCredentials): Promise<LoginResult>;

    /**
     * Restores the session and preserves any refresh error
     *
     * @param {number} [params.requestRevision] Session revision used by the failed request
     * @returns Session restoration result
     */
    restoreSessionResult(params?: SessionRestoreParams): Promise<SessionRestoreResult>;

    /**
     * Closes the current authentication session
     *
     * @returns Logout outcome
     */
    logout(): Promise<ApiResponse<void>>;

    /**
     * Clears the current authentication session
     */
    clearSession(): void;

    /**
     * Returns the current authentication revision
     *
     * @returns Current authentication revision
     */
    getRevision(): number;
}
