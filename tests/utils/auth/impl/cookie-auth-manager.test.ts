import assert from "node:assert/strict";
import { test } from "node:test";
import { AxiosError, create, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import type { SessionUser } from "../../../../src/types/auth/session.ts";
import type AuthManagerDependencies from "../../../../src/types/auth/auth-manager.ts";
import type ApiClient from "../../../../src/utils/api/api-client.ts";
import CookieAuthManager from "../../../../src/utils/auth/impl/cookie-auth-manager.ts";
import AxiosApiClient from "../../../../src/utils/api/impl/axios-api-client.ts";

const CSRF = { token: "csrf", headerName: "X-XSRF-TOKEN", parameterName: "_csrf" };
const USER: SessionUser = { id: "11111111-1111-4111-8111-111111111111", username: "admin", roles: ["ADMIN"] };

function response(config: InternalAxiosRequestConfig, data: unknown, status = 200): AxiosResponse<unknown> {
    const result = { config, data, status, statusText: String(status), headers: {} };
    if (config.validateStatus && !config.validateStatus(status)) {
        throw new AxiosError("Request failed", undefined, config, undefined, result);
    }

    return result;
}

function createSession(apiClient: ApiClient) {
    const state: { isAuthenticated: boolean; user: SessionUser | null } = { isAuthenticated: false, user: null };
    const setIsAuthenticated: AuthManagerDependencies["setIsAuthenticated"] = (update) => {
        state.isAuthenticated = typeof update === "function" ? update(state.isAuthenticated) : update;
    };
    const setUser: AuthManagerDependencies["setUser"] = (update) => {
        state.user = typeof update === "function" ? update(state.user) : update;
    };
    return { auth: new CookieAuthManager({ setIsAuthenticated, setUser, apiClient }), state };
}

test("shares concurrent restoration and reuses an already renewed revision", async () => {
    let refreshes = 0;
    const apiClient = new AxiosApiClient({
        httpClient: create({
            adapter: async (config) => {
                if (config.url === "/auth/web/csrf") {
                    return response(config, CSRF);
                }

                refreshes += 1;
                await new Promise((resolve) => setTimeout(resolve, 5));
                return response(config, { user: USER });
            }
        })
    });
    const { auth, state } = createSession(apiClient);
    const revision = auth.getRevision();
    const results = await Promise.all([auth.restoreSessionResult(), auth.restoreSessionResult()]);
    assert.ok(results.every(({ success }) => success));
    assert.equal(state.isAuthenticated, true);
    assert.deepEqual(state.user, USER);
    assert.equal((await auth.restoreSessionResult({ requestRevision: revision })).success, true);
    assert.equal(refreshes, 1);
});

test("a delayed restoration cannot authenticate after logout", async () => {
    let release: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => {
        release = resolve;
    });
    const apiClient = new AxiosApiClient({
        httpClient: create({
            adapter: async (config) => {
                if (config.url === "/auth/web/csrf") {
                    return response(config, CSRF);
                }

                if (config.method === "delete") {
                    return response(config, undefined, 204);
                }

                await pending;
                return response(config, { user: USER });
            }
        })
    });
    const { auth, state } = createSession(apiClient);
    const restoring = auth.restoreSessionResult();
    assert.equal((await auth.logout()).success, true);
    release?.();
    assert.equal((await restoring).success, false);
    assert.equal(state.isAuthenticated, false);
    assert.equal(state.user, null);
});

test("renews once before retrying an expired logout", async () => {
    let deletes = 0;
    let refreshes = 0;
    const apiClient = new AxiosApiClient({
        httpClient: create({
            adapter: async (config) => {
                if (config.url === "/auth/web/csrf") {
                    return response(config, CSRF);
                }

                if (config.method === "delete") {
                    deletes += 1;
                    return deletes === 1
                        ? response(config, { code: "EXPIRED", message: "Expired" }, 401)
                        : response(config, undefined, 204);
                }

                refreshes += 1;
                return response(config, { user: USER });
            }
        })
    });
    const { auth, state } = createSession(apiClient);
    assert.equal((await auth.logout()).success, true);
    assert.equal(deletes, 2);
    assert.equal(refreshes, 1);
    assert.equal(state.isAuthenticated, false);
});

test("invalid cookies clear the session and login can authenticate again", async () => {
    const apiClient: ApiClient = {
        async listDeviceOperations() {
            throw new Error("Unexpected operation request");
        },
        async listFtpOperations() {
            throw new Error("Unexpected operation request");
        },
        async resolveDeviceOperationItem() {
            throw new Error("Unexpected operation request");
        },
        async listUsers() {
            throw new Error("Unexpected user request");
        },
        async getUser() {
            throw new Error("Unexpected user request");
        },
        async createUser() {
            throw new Error("Unexpected user request");
        },
        async updateUser() {
            throw new Error("Unexpected user request");
        },
        async changeOwnPassword() {
            throw new Error("Unexpected user request");
        },
        async deleteUser() {
            throw new Error("Unexpected user request");
        },
        async listLogDates() {
            throw new Error("Unexpected log request");
        },
        async readLogPage() {
            throw new Error("Unexpected log request");
        },
        async createSocketSession() {
            throw new Error("Unexpected socket request");
        },
        async refreshSocketSession() {
            throw new Error("Unexpected socket request");
        },
        async deleteSocketSession() {
            throw new Error("Unexpected socket request");
        },
        async login(credentials) {
            assert.deepEqual(credentials, { username: "admin", password: "example" });
            return { success: true, data: { user: USER } };
        },
        async refreshToken() {
            return { success: false, error: { status: 401, code: "INVALID_TOKEN", message: "Expired" } };
        },
        async logout() {
            return { success: true, data: undefined };
        }
    };
    const { auth, state } = createSession(apiClient);
    assert.equal((await auth.restoreSessionResult()).success, false);
    assert.equal(state.isAuthenticated, false);
    assert.equal((await auth.login({ username: "admin", password: "example" })).success, true);
    assert.equal(state.isAuthenticated, true);
});

test("preserves authentication when logout renewal fails to connect", async () => {
    const apiClient = new AxiosApiClient({
        httpClient: create({
            adapter: async (config) => {
                if (config.url === "/auth/web/csrf") {
                    return response(config, CSRF);
                }

                if (config.url === "/auth/web/refresh") {
                    throw new AxiosError("Offline", "ERR_NETWORK", config);
                }

                return config.method === "delete"
                    ? response(config, { code: "EXPIRED", message: "Expired" }, 401)
                    : response(config, { user: USER });
            }
        })
    });
    const { auth, state } = createSession(apiClient);
    assert.equal((await auth.login({ username: "admin", password: "example" })).success, true);
    const result = await auth.logout();
    assert.equal(result.success, false);
    if (!result.success) {
        assert.equal(result.error.code, "NETWORK_ERROR");
    }

    assert.equal(state.isAuthenticated, true);
    assert.deepEqual(state.user, USER);
});
