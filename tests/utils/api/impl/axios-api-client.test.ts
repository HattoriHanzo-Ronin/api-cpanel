import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import { once } from "node:events";
import { AxiosError, create, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import AxiosApiClient from "../../../../src/utils/api/impl/axios-api-client.ts";

const CSRF = { token: "csrf", headerName: "X-XSRF-TOKEN", parameterName: "_csrf" };
const USER = {
    id: "11111111-1111-4111-8111-111111111111",
    username: "admin",
    roles: ["ADMIN"],
    scope: ["ADMIN"],
    extra: { scope: "ADMIN" }
};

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

test("reads the daily event catalog for each service with cookies and an opaque service version", async () => {
    const catalog = [
        { date: "2026-12-30", events: ["auth.login.succeeded", "http.request.failed"] },
        { date: "2026-12-29", events: [] }
    ];
    const client = new AxiosApiClient({
        httpClient: create({
            adapter: async (config) => {
                assert.equal(config.url, "/api/logs");
                assert.equal(config.method, "get");
                assert.equal(config.withCredentials, true);
                assert.equal(config.headers.get("X-XSRF-TOKEN"), undefined);
                assert.deepEqual(Object.keys(config.params), ["service"]);
                assert.equal(config.headers.get("If-None-Match"), undefined);
                return {
                    ...response(config, catalog),
                    headers: { "data-version": "90071992547409931234" }
                };
            }
        })
    });
    for (const service of ["main-api", "api-spring", "thumbnail-generator", "router-cpanel-service"] as const) {
        assert.deepEqual(await client.listLogDates({ service }), {
            success: true,
            data: { dates: catalog, dataVersion: "90071992547409931234" }
        });
    }
});

test("preserves query filters and quoted ETags and accepts an empty 304 response", async () => {
    let requests = 0;
    const page = { records: [], nextPage: null, totalPages: 0 };
    const client = new AxiosApiClient({
        httpClient: create({
            adapter: async (config) => {
                requests += 1;
                assert.equal(config.url, "/api/logs");
                assert.deepEqual(config.params, {
                    service: "main-api",
                    date: "2026-12-30",
                    page: 2,
                    level: "warn",
                    event: "http.request.failed"
                });
                if (requests === 1) {
                    assert.equal(config.headers.get("If-None-Match"), undefined);
                    return {
                        ...response(config, page),
                        headers: { etag: '"opaque-query"', "data-version": "service-version" }
                    };
                }

                assert.equal(config.headers.get("If-None-Match"), '"opaque-query"');
                return response(config, "", 304);
            }
        })
    });
    const params = {
        service: "main-api",
        date: "2026-12-30",
        page: 2,
        level: "warn",
        event: "http.request.failed"
    } as const;
    assert.deepEqual(await client.readLogPage(params), {
        success: true,
        data: { ...page, version: '"opaque-query"', dataVersion: "service-version" }
    });
    assert.deepEqual(await client.readLogPage({ ...params, knownVersion: '"opaque-query"' }), {
        success: true,
        data: null
    });
});

test("defaults to the first unfiltered page and rejects unexpected 304 or missing versions", async () => {
    let requests = 0;
    const client = new AxiosApiClient({
        httpClient: create({
            adapter: async (config) => {
                requests += 1;
                assert.deepEqual(config.params, {
                    service: "main-api",
                    date: "2026-12-30",
                    page: 1,
                    level: undefined,
                    event: undefined
                });
                return requests === 1
                    ? response(config, "", 304)
                    : response(config, { records: [], nextPage: null, totalPages: 0 });
            }
        })
    });
    const params = { service: "main-api", date: "2026-12-30" } as const;
    const unchanged = await client.readLogPage(params);
    assert.equal(unchanged.success, false);
    const missingVersion = await client.readLogPage(params);
    assert.equal(missingVersion.success, false);
    if (!missingVersion.success) {
        assert.equal(missingVersion.error.code, "INVALID_RESPONSE");
    }
});

test("preserves legacy log errors and structured authorization errors", async () => {
    for (const status of [400, 401, 403, 404, 405, 500]) {
        const body =
            status === 401 || status === 403
                ? { code: "ACCESS_DENIED", message: "No access" }
                : { error: "Log request failed" };
        const client = new AxiosApiClient({
            httpClient: create({ adapter: async (config) => response(config, body, status) })
        });
        const result = await client.listLogDates({ service: "main-api" });
        assert.deepEqual(result, {
            success: false,
            error: {
                code: "code" in body ? body.code : "HTTP_ERROR",
                message: "message" in body ? body.message : body.error,
                status
            }
        });
    }
});

test("creates, renews and deletes socket sessions with cookies, CSRF and no body", async () => {
    const paths: string[] = [];
    const session = { id: "session-id", expiresAt: "2026-12-30T12:00:00Z" };
    const client = new AxiosApiClient({
        httpClient: create({
            adapter: async (config) => {
                if (config.url === "/auth/web/csrf") {
                    return response(config, CSRF);
                }

                assert.equal(config.withCredentials, true);
                assert.equal(config.headers.get("X-XSRF-TOKEN"), CSRF.token);
                assert.equal(config.data, undefined);
                paths.push(`${config.method} ${config.url}`);
                return response(
                    config,
                    config.method === "delete" ? undefined : session,
                    config.method === "delete" ? 204 : 200
                );
            }
        })
    });
    assert.deepEqual(await client.createSocketSession(), { success: true, data: session });
    assert.deepEqual(await client.refreshSocketSession({ id: session.id }), { success: true, data: session });
    assert.deepEqual(await client.deleteSocketSession({ id: session.id }), { success: true, data: undefined });
    assert.deepEqual(paths, [
        "post /socket-sessions",
        "post /socket-sessions/session-id/refresh",
        "delete /socket-sessions/session-id"
    ]);
});

test("accepts an empty daily catalog", async () => {
    const client = new AxiosApiClient({
        httpClient: create({
            adapter: async function emptyCatalog(config) {
                return { ...response(config, []), headers: { "data-version": "empty-service" } };
            }
        })
    });
    assert.deepEqual(await client.listLogDates({ service: "api-spring" }), {
        success: true,
        data: { dates: [], dataVersion: "empty-service" }
    });
});

test("encodes exact event names and combines event and level in the HTTP query", async (context) => {
    const event = "HTTP.request/failed?reason=a+b&name=á";
    const server = createServer((request, responseMessage) => {
        const url = new URL(request.url!, "http://localhost");
        assert.equal(request.method, "GET");
        assert.equal(url.pathname, "/api/logs");
        assert.equal(url.searchParams.get("service"), "api-spring");
        assert.equal(url.searchParams.get("date"), "2026-12-30");
        assert.equal(url.searchParams.get("event"), event);
        assert.equal(url.searchParams.getAll("event").length, 1);
        assert.equal(url.searchParams.get("level"), "error");
        assert.equal(url.searchParams.get("page"), "1");
        assert.equal(url.searchParams.has("knownVersion"), false);
        assert.equal(request.headers["if-none-match"], '"exact-query"');
        responseMessage.writeHead(200, {
            "Content-Type": "application/json",
            "Data-Version": "catalog-version",
            ETag: '"new-query"'
        });
        responseMessage.end(JSON.stringify({ records: [], nextPage: null, totalPages: 0 }));
    });
    context.after(() => {
        server.closeAllConnections();
        server.close();
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address === "object");
    const client = new AxiosApiClient({
        httpClient: create({ baseURL: `http://127.0.0.1:${address.port}`, proxy: false })
    });
    assert.deepEqual(
        await client.readLogPage({
            service: "api-spring",
            date: "2026-12-30",
            level: "error",
            event,
            knownVersion: '"exact-query"'
        }),
        {
            success: true,
            data: { records: [], nextPage: null, totalPages: 0, version: '"new-query"', dataVersion: "catalog-version" }
        }
    );
});

test("lists users with opaque versions and retrieves basic or ACL details", async () => {
    const user = {
        id: "user-id",
        username: "operator",
        active: true,
        created_at: "2026-12-30T00:00:00Z",
        updated_at: null
    };
    const paths: string[] = [];
    const client = new AxiosApiClient({
        httpClient: create({
            adapter: async (config) => {
                assert.equal(config.method, "get");
                assert.equal(config.withCredentials, true);
                assert.equal(config.headers.Accept, "application/json");
                assert.equal(config.headers.get("If-None-Match"), undefined);
                paths.push(config.url!);
                return config.url === "/users"
                    ? { ...response(config, [user]), headers: { "data-version": "90071992547409931234" } }
                    : response(config, { ...user, roles: ["FTP"] });
            }
        })
    });
    assert.deepEqual(await client.listUsers(), {
        success: true,
        data: { users: [user], version: "90071992547409931234" }
    });
    assert.deepEqual(await client.getUser({ id: user.id }), { success: true, data: { ...user, roles: ["FTP"] } });
    assert.deepEqual(paths, ["/users", "/users/user-id"]);
});

test("user mutations send exact partial bodies with cookies and CSRF", async () => {
    const requests: { method?: string; url?: string; data: unknown }[] = [];
    const user = {
        id: "user-id",
        username: "operator",
        active: true,
        created_at: "2026-12-30T00:00:00Z",
        updated_at: null,
        roles: ["ADMIN"],
        scope: ["ADMIN"]
    };
    const client = new AxiosApiClient({
        httpClient: create({
            adapter: async (config) => {
                if (config.url === "/auth/web/csrf") {
                    return response(config, CSRF);
                }

                assert.equal(config.withCredentials, true);
                assert.equal(config.headers.get("X-XSRF-TOKEN"), CSRF.token);
                requests.push({
                    method: config.method,
                    url: config.url,
                    data: config.data === undefined ? undefined : JSON.parse(config.data)
                });
                if (config.url === "/users/password") {
                    return response(config, "", 200);
                }

                return response(
                    config,
                    config.method === "delete" ? { id: user.id } : user,
                    config.method === "post" ? 201 : 200
                );
            }
        })
    });
    const createRequest = {
        username: "operator",
        password: "ExamplePass123!",
        active: true,
        roles: ["ADMIN"] as const,
        scope: ["ADMIN"] as const
    };
    assert.equal((await client.createUser(createRequest)).success, true);
    assert.equal((await client.updateUser({ id: user.id, scope: ["ADMIN", "NET"] })).success, true);
    assert.deepEqual(
        await client.changeOwnPassword({ currentPassword: "ExamplePass123!", newPassword: "AnotherPass456!" }),
        { success: true, data: undefined }
    );
    assert.deepEqual(await client.deleteUser({ id: user.id }), { success: true, data: { id: user.id } });
    assert.deepEqual(requests, [
        { method: "post", url: "/users", data: createRequest },
        { method: "patch", url: "/users", data: { id: user.id, scope: ["ADMIN", "NET"] } },
        {
            method: "patch",
            url: "/users/password",
            data: { currentPassword: "ExamplePass123!", newPassword: "AnotherPass456!" }
        },
        { method: "delete", url: "/users/user-id", data: undefined }
    ]);
});

test("user business errors preserve validation, permissions, missing accounts and deletion conflicts", async () => {
    for (const [status, code] of [
        [400, "VALIDATION_FAILED"],
        [401, "USER_INCORRECT_PASSWORD"],
        [403, "ACL_PERMISSION_DENIED"],
        [404, "USER_NOT_FOUND"],
        [409, "USER_HAS_FTP_OPERATIONS"],
        [409, "USER_USERNAME_ALREADY_EXISTS"]
    ] as const) {
        const error = { code, message: "Request rejected", details: { field: "username", message: "Invalid" } };
        const client = new AxiosApiClient({
            httpClient: create({
                adapter: async function rejectUserRequest(config) {
                    return config.url === "/auth/web/csrf" ? response(config, CSRF) : response(config, error, status);
                }
            })
        });
        assert.deepEqual(await client.updateUser({ id: "user-id", username: "renamed" }), {
            success: false,
            error: { ...error, status }
        });
    }
});

test("reads every persisted operation endpoint with exact filters and opaque Data-Version", async () => {
    const device = {
        id: "device-op",
        device_id: "device",
        type: "UPDATE",
        status: "FAILED",
        created_at: "2026-12-31T12:00:00Z",
        items: [
            {
                id: "item",
                router_id: "router",
                ctype: "WIFI",
                action: "DEL",
                key: null,
                position: 1,
                status: "FAILED",
                old_mac: "AA:BB:CC:DD:EE:FF"
            }
        ]
    };
    const ftp = {
        id: "ftp-op",
        parent_id: "parent",
        user_id: "owner",
        queue_position: 0,
        type: "MOVE",
        status: "QUEUED",
        created_at: "2026-12-31T12:00:00Z",
        items: [{ id: "item", operation_id: "ftp-op", source_path: "file", destination_path: null, status: "PENDING" }]
    };
    const requests: { url?: string; params: unknown }[] = [];
    const client = new AxiosApiClient({
        httpClient: create({
            adapter: async (config) => {
                assert.equal(config.method, "get");
                assert.equal(config.withCredentials, true);
                assert.equal(config.headers.Accept, "application/json");
                assert.equal(config.headers.get("If-None-Match"), undefined);
                requests.push({ url: config.url, params: config.params });
                return {
                    ...response(config, {
                        page: 2,
                        pageSize: 10,
                        data: [config.url?.endsWith("/ftp") ? ftp : device],
                        hasMore: true
                    }),
                    headers: { "data-version": "90071992547409931234" }
                };
            }
        })
    });
    const devicesQuery = {
        page: 2,
        pageSize: 10,
        deviceId: "device",
        routerId: "router",
        type: "UPDATE" as const,
        status: "FAILED" as const
    };
    const ftpQuery = {
        page: 2,
        pageSize: 10,
        userId: "owner",
        parentId: "parent",
        type: "MOVE" as const,
        status: "QUEUED" as const
    };
    assert.deepEqual(await client.listDeviceOperations(devicesQuery), {
        success: true,
        data: { page: 2, pageSize: 10, data: [device], hasMore: true, version: "90071992547409931234" }
    });
    assert.deepEqual(await client.listFtpOperations(ftpQuery), {
        success: true,
        data: { page: 2, pageSize: 10, data: [ftp], hasMore: true, version: "90071992547409931234" }
    });
    assert.deepEqual(requests, [
        { url: "/operations/devices", params: devicesQuery },
        { url: "/operations/ftp", params: ftpQuery }
    ]);
});

test("operation pages accept empty data but require a dataset version and reject 304", async () => {
    for (const outcome of ["empty", "unversioned", "not-modified"] as const) {
        const client = new AxiosApiClient({
            httpClient: create({
                adapter: async function operationResponse(config) {
                    return {
                        ...response(
                            config,
                            { page: 1, pageSize: 25, data: [], hasMore: false },
                            outcome === "not-modified" ? 304 : 200
                        ),
                        headers: outcome === "unversioned" ? {} : { "data-version": "0" }
                    };
                }
            })
        });
        const result = await client.listFtpOperations({});
        if (outcome === "empty") {
            assert.deepEqual(result, {
                success: true,
                data: { page: 1, pageSize: 25, data: [], hasMore: false, version: "0" }
            });
        } else {
            assert.equal(result.success, false);
        }
    }
});

test("manual device resolution encodes both identifiers, sends cookies and CSRF, and accepts an empty 204", async () => {
    const requests: unknown[] = [];
    const client = new AxiosApiClient({
        httpClient: create({
            adapter: async function operationResponse(config) {
                if (config.url === "/auth/web/csrf") {
                    return response(config, CSRF);
                }

                assert.equal(config.withCredentials, true);
                assert.equal(config.headers.get("X-XSRF-TOKEN"), CSRF.token);
                requests.push({ method: config.method, path: config.url, body: JSON.parse(config.data) });
                return response(config, "", 204);
            }
        })
    });
    assert.deepEqual(
        await client.resolveDeviceOperationItem({ id: "operation/id", itemId: "item/id", resolved: true }),
        { success: true, data: undefined }
    );
    assert.deepEqual(
        await client.resolveDeviceOperationItem({ id: "operation/id", itemId: "item/id", resolved: false }),
        { success: true, data: undefined }
    );
    assert.deepEqual(requests, [
        { method: "patch", path: "/operations/devices/operation%2Fid/items/item%2Fid", body: { resolved: true } },
        { method: "patch", path: "/operations/devices/operation%2Fid/items/item%2Fid", body: { resolved: false } }
    ]);
});

test("operation validation, permission errors and stale resolution items preserve API details", async () => {
    for (const [status, code] of [
        [400, "VALIDATION_FAILED"],
        [403, "ACL_PERMISSION_DENIED"],
        [404, "DEVICE_OPERATION_ITEM_NOT_FOUND"]
    ] as const) {
        const error = {
            code,
            message: "Operation rejected",
            details: [{ field: "deviceId", message: "Invalid identifier" }]
        };
        const client = new AxiosApiClient({
            httpClient: create({
                adapter: async function operationResponse(config) {
                    return config.url === "/auth/web/csrf" ? response(config, CSRF) : response(config, error, status);
                }
            })
        });
        assert.deepEqual(await client.listDeviceOperations({ deviceId: "invalid" }), {
            success: false,
            error: { ...error, status }
        });
        assert.deepEqual(await client.resolveDeviceOperationItem({ id: "operation", itemId: "item", resolved: true }), {
            success: false,
            error: { ...error, status }
        });
    }
});
