import type AuthManager from "../auth-manager.ts";
import type { ApiResponse } from "../../../types/api/api-response.ts";
import type AuthManagerDependencies from "../../../types/auth/auth-manager.ts";
import type {
    LoginCredentials,
    LoginResponse,
    LoginResult,
    SessionRestoreParams,
    SessionRestoreResult
} from "../../../types/auth/session.ts";

/**
 * Cookie authentication manager
 *
 * @author HattoriHanzo-Ronin
 */
export default class CookieAuthManager implements AuthManager {
    private readonly dependencies: AuthManagerDependencies;
    private restoreSessionRequest: Promise<SessionRestoreResult> | null = null;
    private sessionRevision = 0;
    private sessionActive = false;

    constructor(dependencies: AuthManagerDependencies) {
        this.dependencies = dependencies;
    }

    async login(credentials: LoginCredentials) {
        if (this.restoreSessionRequest) {
            await this.restoreSessionRequest;
        }

        const { apiClient } = this.dependencies;
        const result = await this.authenticate(() => apiClient.login(credentials));
        const outcome: LoginResult = result.success ? { success: true } : result;
        return outcome;
    }

    restoreSessionResult(params: SessionRestoreParams = {}) {
        const { requestRevision } = params;
        if (requestRevision !== undefined && requestRevision !== this.sessionRevision) {
            const result: SessionRestoreResult = { success: this.sessionActive };
            return Promise.resolve(result);
        }

        this.restoreSessionRequest ??= this.restoreCurrentSession().finally(() => {
            this.restoreSessionRequest = null;
        });
        return this.restoreSessionRequest;
    }

    logout() {
        return this.logoutSession(true);
    }

    clearSession() {
        const { setIsAuthenticated, setUser } = this.dependencies;
        this.sessionRevision += 1;
        this.sessionActive = false;
        setUser(null);
        setIsAuthenticated(false);
    }

    getRevision() {
        return this.sessionRevision;
    }

    private async logoutSession(canRetry: boolean): Promise<ApiResponse<void>> {
        const { apiClient } = this.dependencies;
        const revision = this.sessionRevision;
        const result = await apiClient.logout();
        if (result.success) {
            this.clearSession();
            return result;
        }

        if (result.error.status !== 401) {
            return result;
        }

        if (!canRetry) {
            this.clearSession();
            return result;
        }

        const restored = await this.restoreSessionResult({ requestRevision: revision });
        if (!restored.success) {
            return restored.error ? { success: false, error: restored.error } : result;
        }

        return this.logoutSession(false);
    }

    private async restoreCurrentSession(): Promise<SessionRestoreResult> {
        const { apiClient } = this.dependencies;
        const result = await this.authenticate(() => apiClient.refreshToken());
        return result.success ? { success: true } : result;
    }

    private async authenticate(
        request: () => Promise<ApiResponse<LoginResponse>>
    ): Promise<ApiResponse<LoginResponse>> {
        const { setIsAuthenticated, setUser } = this.dependencies;
        const revision = this.sessionRevision;
        const result = await request();
        if (revision !== this.sessionRevision) {
            return { success: false, error: { code: "SESSION_INVALIDATED", message: "La sesión ha caducado." } };
        }

        if (result.success) {
            setUser(result.data.user);
            this.sessionRevision += 1;
            this.sessionActive = true;
            setIsAuthenticated(true);
        }

        if (!result.success && result.error.status === 401) {
            this.clearSession();
        }

        return result;
    }
}
