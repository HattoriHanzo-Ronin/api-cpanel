import assert from "node:assert/strict";
import { test } from "node:test";
import { AxiosError, create, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import AxiosApiClient from "../../../../src/utils/api/impl/axios-api-client.ts";

const CSRF = { token: "csrf", headerName: "X-XSRF-TOKEN", parameterName: "_csrf" };
const USER = { username: "admin", roles: ["ADMIN"], extra: { scope: "ADMIN" } };

function response(config: InternalAxiosRequestConfig, data: unknown, status = 200): AxiosResponse<unknown> {
    const result = { config, data, status, statusText: String(status), headers: {} };
    if (config.validateStatus && !config.validateStatus(status)) {
        throw new AxiosError("Request failed", undefined, config, undefined, result);
    }

    return result;
}

test("uses cookies and CSRF for mutations and obtains fresh CSRF after logout", async () => {
    let csrfRequests = 0;
    const client = new AxiosApiClient({
        httpClient: create({
            adapter: async (config) => {
                assert.equal(config.withCredentials, true);
                assert.equal(config.headers.Accept, "application/json");
                if (config.url === "/auth/web/csrf") {
                    csrfRequests += 1;
                    return response(config, { ...CSRF, token: `csrf-${csrfRequests}` });
                }

                assert.equal(config.headers.get("X-XSRF-TOKEN"), `csrf-${csrfRequests}`);
                if (config.method === "delete") {
                    assert.equal(config.data, undefined);
                    return response(config, undefined, 204);
                }

                assert.deepEqual(JSON.parse(config.data), { username: "admin", password: "example" });
                return response(config, { user: USER });
            }
        })
    });
    assert.deepEqual(await client.login({ username: "admin", password: "example" }), {
        success: true,
        data: { user: USER }
    });
    assert.equal((await client.logout()).success, true);
    assert.equal((await client.login({ username: "admin", password: "example" })).success, true);
    assert.equal(csrfRequests, 2);
});

test("returns authentication errors and preserves validation details without renewing", async () => {
    let calls = 0;
    const error = {
        code: "ACL_PERMISSION_DENIED",
        message: "Sin permisos",
        details: { field: "roles", message: "ADMIN required" }
    };
    const client = new AxiosApiClient({
        httpClient: create({
            adapter: async (config) => {
                if (config.url === "/auth/web/csrf") {
                    return response(config, CSRF);
                }

                calls += 1;
                return response(config, error, 403);
            }
        })
    });
    assert.deepEqual(await client.login({ username: "admin", password: "example" }), {
        success: false,
        error: { ...error, status: 403 }
    });
    assert.equal(calls, 1);
});

test("reports connection failures and permits retrying CSRF initialization", async () => {
    let calls = 0;
    const client = new AxiosApiClient({
        httpClient: create({
            adapter: async (config) => {
                if (config.url === "/auth/web/csrf") {
                    calls += 1;
                    if (calls === 1) {
                        throw new AxiosError("Offline", "ERR_NETWORK", config);
                    }

                    return response(config, CSRF);
                }

                return response(config, { user: USER });
            }
        })
    });
    const failed = await client.login({ username: "admin", password: "example" });
    assert.equal(failed.success, false);
    if (!failed.success) {
        assert.equal(failed.error.code, "NETWORK_ERROR");
    }

    assert.equal((await client.login({ username: "admin", password: "example" })).success, true);
    assert.equal(calls, 2);
});

test("shares CSRF initialization across concurrent mutations", async () => {
    let csrfRequests = 0;
    const client = new AxiosApiClient({
        httpClient: create({
            adapter: async (config) => {
                if (config.url === "/auth/web/csrf") {
                    csrfRequests += 1;
                    await new Promise((resolve) => setTimeout(resolve, 5));
                    return response(config, CSRF);
                }

                assert.equal(config.headers.get("X-XSRF-TOKEN"), CSRF.token);
                return response(config, { user: USER });
            }
        })
    });
    const results = await Promise.all([
        client.login({ username: "admin", password: "example" }),
        client.refreshToken()
    ]);
    assert.ok(results.every(({ success }) => success));
    assert.equal(csrfRequests, 1);
});
