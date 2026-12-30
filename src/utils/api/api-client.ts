import type { ApiResponse } from "../../types/api/api-response";
import type { LoginCredentials, LoginResponse } from "../../types/auth/session";

/**
 * API operations for cookie authentication
 *
 * @author HattoriHanzo-Ronin
 */
export default interface ApiClient {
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
