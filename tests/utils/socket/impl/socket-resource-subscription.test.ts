import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import { test } from "node:test";
import { AxiosError, create, type InternalAxiosRequestConfig } from "axios";
import type { ApiError } from "../../../../src/types/api/api-response.ts";
import AxiosApiClient from "../../../../src/utils/api/impl/axios-api-client.ts";
import SocketResourceSubscription from "../../../../src/utils/socket/impl/socket-resource-subscription.ts";

const CSRF = { token: "csrf", headerName: "X-XSRF-TOKEN", parameterName: "_csrf" };

function createFixture(
    options: {
        createSession?: () => Promise<void>;
        failure?: (config: InternalAxiosRequestConfig) => ApiError | undefined;
    } = {}
) {
    const { createSession, failure: requestFailure } = options;
    const sockets: WebSocket[] = [];
    const sent: string[] = [];
    const deleted: string[] = [];
    const errors: (string | null)[] = [];
    let sessions = 0;
    let renewals = 0;
    let changes = 0;
    const apiClient = new AxiosApiClient({
        httpClient: create({
            adapter: async (config: InternalAxiosRequestConfig) => {
                const failure = requestFailure?.(config);
                if (failure) {
                    throw new AxiosError("Request failed", undefined, config, undefined, {
                        config,
                        data: failure,
                        status: failure.status ?? 500,
                        statusText: "Failure",
                        headers: {}
                    });
                }

                let data: unknown = CSRF;
                if (config.url === "/socket-sessions") {
                    await createSession?.();
                    sessions += 1;
                    data = { id: `session-${sessions}`, expiresAt: new Date(Date.now() + 20000).toISOString() };
                }

                if (config.url?.endsWith("/refresh")) {
                    renewals += 1;
                    data = { id: `session-${sessions}`, expiresAt: new Date(Date.now() + 60000).toISOString() };
                }

                if (config.method === "delete") {
                    deleted.push(config.url!);
                    data = undefined;
                }

                return { config, data, status: config.method === "delete" ? 204 : 200, statusText: "OK", headers: {} };
            }
        })
    });
    Object.defineProperty(globalThis, "location", {
        value: new URL("https://panel.example.test/logs"),
        configurable: true
    });
    const subscription = new SocketResourceSubscription({
        executeApiRequest: (request) => request(apiClient),
        createSocket: (url) => {
            assert.equal(url, `wss://panel.example.test/events/session-${sessions}`);
            const socket = {
                onopen: null,
                onclose: null,
                onerror: null,
                onmessage: null,
                send(data: string) {
                    sent.push(data);
                },
                close() {
                    socket.onclose?.(new CloseEvent("close", { code: 1000 }));
                }
            } as WebSocket;
            sockets.push(socket);
            return socket;
        }
    });
    const params = {
        entity: "logs" as const,
        service: "main-api" as const,
        onChange: () => {
            changes += 1;
        },
        onError: (message: string | null) => {
            errors.push(message);
        }
    };
    return { subscription, params, sockets, sent, deleted, errors, counts: () => ({ sessions, renewals, changes }) };
}

function open(socket: WebSocket): void {
    socket.onopen?.call(socket, new Event("open"));
}

function sendMessage(socket: WebSocket, data: unknown): void {
    socket.onmessage?.call(socket, new MessageEvent("message", { data: JSON.stringify(data) }));
}

test("subscribes only to logs and invalidates matching opaque versions once", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const { subscription, params, sockets, sent, counts, errors, deleted } = createFixture();
    context.after(() => subscription.stop());
    subscription.start(params);
    await setImmediate();
    const socket = sockets[0]!;
    open(socket);
    assert.deepEqual(sent, ['{"entities":["logs"]}']);
    assert.equal(counts().changes, 1);
    sendMessage(socket, { entity: "logs", service: "thumbnail-generator", version: "other" });
    sendMessage(socket, { entity: "device_operations", version: "42" });
    sendMessage(socket, { entity: "logs", service: "main-api", version: 42 });
    const update = { entity: "logs", service: "main-api", version: "90071992547409931234" };
    sendMessage(socket, update);
    sendMessage(socket, update);
    assert.equal(counts().changes, 2);
    sendMessage(socket, { code: "ACL_PERMISSION_DENIED", message: "No permission" });
    socket.onclose?.call(socket, new CloseEvent("close", { code: 1008 }));
    await setImmediate();
    context.mock.timers.tick(60000);
    await setImmediate();
    assert.equal(counts().sessions, 1);
    assert.equal(errors.at(-1), "No permission");
    assert.deepEqual(deleted, ["/socket-sessions/session-1"]);
    await subscription.stop();
    sendMessage(socket, { ...update, version: "new" });
    assert.equal(counts().changes, 2);
});

test("renews according to expiresAt and reconnects with a new session and resource reload", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.parse("2026-12-30T00:00:00Z") });
    const { subscription, params, sockets, counts, deleted } = createFixture();
    context.after(() => subscription.stop());
    subscription.start(params);
    await setImmediate();
    open(sockets[0]!);
    context.mock.timers.tick(10000);
    await setImmediate();
    assert.equal(counts().renewals, 1);
    context.mock.timers.tick(20000);
    await setImmediate();
    assert.equal(counts().renewals, 1);
    sockets[0]!.onclose?.call(sockets[0]!, new CloseEvent("close", { code: 1006 }));
    await setImmediate();
    context.mock.timers.tick(1000);
    await setImmediate();
    assert.equal(counts().sessions, 2);
    assert.deepEqual(deleted, ["/socket-sessions/session-1"]);
    open(sockets[1]!);
    assert.equal(counts().changes, 2);
    await subscription.stop();
    context.mock.timers.tick(60000);
    await setImmediate();
    assert.equal(counts().sessions, 2);
    assert.deepEqual(deleted, ["/socket-sessions/session-1", "/socket-sessions/session-2"]);
});

test("releases a session that finishes creation after leaving the screen", async () => {
    let release: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => {
        release = resolve;
    });
    const { subscription, params, sockets, deleted } = createFixture({ createSession: () => pending });
    subscription.start(params);
    await setImmediate();
    const stopped = subscription.stop();
    release?.();
    await stopped;
    assert.equal(sockets.length, 0);
    assert.deepEqual(deleted, ["/socket-sessions/session-1"]);
});

test("recovers after interrupted logout but cannot restart an abandoned subscription", async (context) => {
    const { subscription, params, sockets, counts } = createFixture();
    context.after(() => subscription.stop());
    subscription.start(params);
    await setImmediate();
    open(sockets[0]!);
    await subscription.pause();
    subscription.restart();
    await setImmediate();
    assert.equal(counts().sessions, 2);
    await subscription.stop();
    subscription.restart();
    await setImmediate();
    assert.equal(counts().sessions, 2);
});

test("changing service during session creation releases the old session before connecting", async (context) => {
    let release: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => {
        release = resolve;
    });
    const { subscription, params, sockets, deleted, counts } = createFixture({ createSession: () => pending });
    context.after(() => subscription.stop());
    subscription.start(params);
    await setImmediate();
    subscription.start({ ...params, service: "router-cpanel-service" });
    release?.();
    await setImmediate();
    assert.deepEqual(deleted, ["/socket-sessions/session-1"]);
    assert.equal(sockets.length, 1);
    open(sockets[0]!);
    sendMessage(sockets[0]!, { entity: "logs", service: "main-api", version: "old" });
    assert.equal(counts().changes, 1);
    sendMessage(sockets[0]!, { entity: "logs", service: "router-cpanel-service", version: "new" });
    assert.equal(counts().changes, 2);
});

test("recovers invalid or expired sessions immediately when renewal says the session is missing", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.parse("2026-12-30T00:00:00Z") });
    for (const [status, code] of [
        [404, "SOCKET_SESSION_NOT_FOUND"],
        [401, "SOCKET_SESSION_INVALID"]
    ] as const) {
        let failed = false;
        const { subscription, params, sockets, counts, deleted } = createFixture({
            failure: ({ url }) => {
                if (url?.endsWith("/refresh") && !failed) {
                    failed = true;
                    return { status, code, message: "Session expired" };
                }

                return undefined;
            }
        });
        context.after(() => subscription.stop());
        subscription.start(params);
        await setImmediate();
        const firstSocket = sockets[0]!;
        open(firstSocket);
        context.mock.timers.tick(10000);
        await setImmediate();
        assert.equal(counts().sessions, 2);
        assert.equal(firstSocket.onclose, null);
        assert.equal(firstSocket.onmessage, null);
        open(sockets[1]!);
        assert.equal(counts().changes, 2);
        await subscription.stop();
        assert.deepEqual(deleted, ["/socket-sessions/session-2"]);
    }
});

test("recovers socket limit errors even when the server closes with 1008", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const { subscription, params, sockets, counts, errors } = createFixture();
    context.after(() => subscription.stop());
    subscription.start(params);
    await setImmediate();
    for (const [index, code] of ["SOCKET_CONNECTION_LIMIT_REACHED", "SOCKET_CONNECTION_CAPACITY_REACHED"].entries()) {
        const socket = sockets[index]!;
        open(socket);
        sendMessage(socket, { code, message: "Socket limit reached" });
        socket.onclose?.call(socket, new CloseEvent("close", { code: 1008 }));
        await setImmediate();
        assert.equal(errors.at(-1), "Socket limit reached");
        context.mock.timers.tick((index + 1) * 1000);
        await setImmediate();
        assert.equal(counts().sessions, index + 2);
    }
});

test("backs off after HTTP capacity errors and cancels recovery when leaving the screen", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    let attempts = 0;
    const { subscription, params, sockets } = createFixture({
        failure: ({ url }) => {
            if (url === "/socket-sessions") {
                attempts += 1;
                return { status: 429, code: "SOCKET_CONNECTION_CAPACITY_REACHED", message: "At capacity" };
            }

            return undefined;
        }
    });
    context.after(() => subscription.stop());
    subscription.start(params);
    await setImmediate();
    assert.equal(attempts, 1);
    for (const delay of [1000, 2000, 3000, 15000, 15000]) {
        const before: number = attempts;
        context.mock.timers.tick(delay - 1);
        await setImmediate();
        assert.equal(attempts, before);
        context.mock.timers.tick(1);
        await setImmediate();
        assert.equal(attempts, before + 1);
    }

    await subscription.stop();
    context.mock.timers.tick(60000);
    await setImmediate();
    assert.equal(attempts, 6);
    assert.equal(sockets.length, 0);
});

test("recreates a socket after an unexplained policy close", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const { subscription, params, sockets, counts } = createFixture();
    context.after(() => subscription.stop());
    subscription.start(params);
    await setImmediate();
    open(sockets[0]!);
    sockets[0]!.onclose?.call(sockets[0]!, new CloseEvent("close", { code: 1008 }));
    await setImmediate();
    context.mock.timers.tick(1000);
    await setImmediate();
    assert.equal(counts().sessions, 2);
});

test("releases a replacement session when the screen closes during expired-session recovery", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.parse("2026-12-30T00:00:00Z") });
    let release: (() => void) | undefined;
    let creations = 0;
    const pending = new Promise<void>((resolve) => {
        release = resolve;
    });
    const { subscription, params, sockets, deleted } = createFixture({
        createSession: async () => {
            creations += 1;
            if (creations === 2) {
                await pending;
            }
        },
        failure: ({ url }) => {
            if (url?.endsWith("/refresh")) {
                return { status: 404, code: "SOCKET_SESSION_NOT_FOUND", message: "Session expired" };
            }

            return undefined;
        }
    });
    subscription.start(params);
    await setImmediate();
    open(sockets[0]!);
    context.mock.timers.tick(10000);
    await setImmediate();
    assert.equal(creations, 2);
    const stopped = subscription.stop();
    release?.();
    await stopped;
    assert.equal(sockets.length, 1);
    assert.deepEqual(deleted, ["/socket-sessions/session-2"]);
});

test("stops recovery after renewal is denied by permissions", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.parse("2026-12-30T00:00:00Z") });
    const { subscription, params, sockets, deleted, counts, errors } = createFixture({
        failure: ({ url }) => {
            if (url?.endsWith("/refresh")) {
                return { status: 403, code: "ACL_PERMISSION_DENIED", message: "Permission denied" };
            }

            return undefined;
        }
    });
    context.after(() => subscription.stop());
    subscription.start(params);
    await setImmediate();
    open(sockets[0]!);
    context.mock.timers.tick(10000);
    await setImmediate();
    assert.equal(errors.at(-1), "Permission denied");
    context.mock.timers.tick(60000);
    await setImmediate();
    assert.equal(counts().sessions, 1);
    assert.deepEqual(deleted, ["/socket-sessions/session-1"]);
});

test("users subscriptions receive global user versions without a service field", async (context) => {
    const { subscription, params, sockets, sent, counts } = createFixture();
    context.after(() => subscription.stop());
    const { onChange, onError } = params;
    subscription.start({ entity: "users", onChange, onError });
    await setImmediate();
    const socket = sockets[0]!;
    open(socket);
    assert.deepEqual(sent, ['{"entities":["users"]}']);
    sendMessage(socket, { entity: "logs", service: "main-api", version: "other" });
    sendMessage(socket, { entity: "users", version: "90071992547409931234" });
    sendMessage(socket, { entity: "users", version: "90071992547409931234" });
    assert.equal(counts().changes, 2);
});

test("operation subscriptions isolate each global entity and invalidate repeated versions only once", async () => {
    for (const entity of ["device_operations", "ftp_operations"] as const) {
        const { subscription, params, sockets, sent, counts, deleted } = createFixture();
        const { onChange, onError } = params;
        subscription.start({ entity, onChange, onError });
        await setImmediate();
        const socket = sockets[0]!;
        open(socket);
        assert.deepEqual(sent, [JSON.stringify({ entities: [entity] })]);
        sendMessage(socket, { entity: "users", version: "wrong-entity" });
        sendMessage(socket, { entity, version: 42 });
        sendMessage(socket, { entity, version: "90071992547409931234" });
        sendMessage(socket, { entity, version: "90071992547409931234" });
        assert.equal(counts().changes, 2);
        await subscription.stop();
        assert.deepEqual(deleted, ["/socket-sessions/session-1"]);
    }
});
