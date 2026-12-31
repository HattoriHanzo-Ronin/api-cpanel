import SOCKET_ERROR from "../../../config/socket/socket-error.ts";
import type { ApiError } from "../../../types/api/api-response.ts";
import SOCKET_API_PATH from "../../../config/socket/socket-api-path.ts";
import type {
    ResourceSubscriptionDependencies,
    ResourceSubscriptionParams,
    ResourceSubscriptionState
} from "../../../types/socket/resource-subscription.ts";
import type ResourceSubscription from "../resource-subscription.ts";

/**
 * Authenticated WebSocket notifications for resource changes
 *
 * @author HattoriHanzo-Ronin
 */
export default class SocketResourceSubscription implements ResourceSubscription {
    private static readonly MAX_TIMER_DELAY_MS = 2147483647;
    private static readonly RETRY_INTERVAL_MS = 1000;
    private static readonly RETRY_LIMIT = 3;
    private static readonly RECOVERY_INTERVAL_MS = 15000;
    private static readonly RECOVERABLE_ERRORS = new Set<string>(Object.values(SOCKET_ERROR));
    private readonly dependencies: ResourceSubscriptionDependencies<WebSocket>;
    private params: ResourceSubscriptionParams | undefined;
    private state: ResourceSubscriptionState<WebSocket> | undefined;
    private cleanup: Promise<void> = Promise.resolve();

    constructor(dependencies: ResourceSubscriptionDependencies<WebSocket>) {
        this.dependencies = dependencies;
    }

    start(params: ResourceSubscriptionParams) {
        const stopped = this.stop();
        this.params = params;
        const state: ResourceSubscriptionState<WebSocket> = { params, closed: false, retries: 0 };
        this.state = state;
        state.pending = stopped.then(async () => {
            if (!state.closed) {
                await this.connect(state);
            }
        });
    }

    restart() {
        if (this.params) {
            this.start(this.params);
        }
    }

    stop() {
        this.params = undefined;
        return this.pause();
    }

    pause() {
        const state = this.state;
        this.state = undefined;
        if (state) {
            state.closed = true;
            clearTimeout(state.renewalTimer);
            clearTimeout(state.reconnectTimer);
            this.closeSocket(state);
            this.cleanup = this.release(state);
        }

        return this.cleanup;
    }

    private async connect(state: ResourceSubscriptionState<WebSocket>): Promise<void> {
        const { executeApiRequest, createSocket } = this.dependencies;
        const result = await executeApiRequest((apiClient) => apiClient.createSocketSession());
        if (!result.success) {
            if (!state.closed) {
                state.params.onError(result.error.message);
                if (this.canRecover(result.error)) {
                    this.reconnect(state);
                }
            }

            return;
        }

        state.session = result.data;
        if (state.closed) {
            return;
        }

        const url = new URL(`${SOCKET_API_PATH.EVENTS}/${encodeURIComponent(result.data.id)}`, location.origin);
        url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
        let socket: WebSocket;
        try {
            socket = createSocket(url.href);
        } catch {
            state.params.onError("No se pudo conectar con las actualizaciones.");
            await this.deleteSession(state);
            this.reconnect(state);
            return;
        }

        state.socket = socket;
        socket.onopen = () => {
            if (state.closed || state.socket !== socket) {
                socket.close();
                return;
            }

            socket.send(JSON.stringify({ entities: [state.params.entity] }));
            state.version = undefined;
            state.error = undefined;
            state.params.onError(null);
            state.params.onChange();
            this.scheduleRenewal(state);
        };
        socket.onmessage = ({ data }: MessageEvent<unknown>) => {
            if (!state.closed && state.socket === socket) {
                this.receive(state, data);
            }
        };
        socket.onerror = () => {
            if (!state.closed && state.socket === socket) {
                state.params.onError("Se ha perdido la conexión de actualizaciones.");
            }
        };
        socket.onclose = () => {
            if (state.socket !== socket) {
                return;
            }

            state.socket = undefined;
            clearTimeout(state.renewalTimer);
            if (state.closed) {
                return;
            }

            state.params.onError(state.error ?? "Las actualizaciones están desconectadas.");
            state.pending = this.deleteSession(state).then(() => {
                if (state.canReconnect !== false) {
                    this.reconnect(state);
                }
            });
        };
    }

    private receive(state: ResourceSubscriptionState<WebSocket>, data: unknown): void {
        if (typeof data !== "string") {
            return;
        }

        let message: unknown;
        try {
            message = JSON.parse(data);
        } catch {
            return;
        }

        if (message === null || typeof message !== "object") {
            return;
        }

        if (
            "code" in message &&
            typeof message.code === "string" &&
            "message" in message &&
            typeof message.message === "string"
        ) {
            const { code, message: errorMessage } = message;
            state.error = errorMessage;
            state.canReconnect = this.canRecover({ code, message: errorMessage });
            state.params.onError(errorMessage);
            return;
        }

        if (
            "entity" in message &&
            message.entity === state.params.entity &&
            (state.params.entity !== "logs" || ("service" in message && message.service === state.params.service)) &&
            "version" in message &&
            typeof message.version === "string" &&
            message.version !== state.version
        ) {
            state.retries = 0;
            state.version = message.version;
            state.params.onChange();
        }
    }

    private scheduleRenewal(state: ResourceSubscriptionState<WebSocket>): void {
        if (!state.session || state.closed) {
            return;
        }

        const remaining = Date.parse(state.session.expiresAt) - Date.now();
        if (!Number.isFinite(remaining) || remaining <= 0) {
            state.socket?.close();
            return;
        }

        clearTimeout(state.renewalTimer);
        state.renewalTimer = setTimeout(
            () => {
                state.pending = this.renew(state);
            },
            Math.min(Math.max(1, remaining / 2), SocketResourceSubscription.MAX_TIMER_DELAY_MS)
        );
    }

    private async renew(state: ResourceSubscriptionState<WebSocket>): Promise<void> {
        if (state.closed || !state.session) {
            return;
        }

        const { id } = state.session;
        const result = await this.dependencies.executeApiRequest((apiClient) => apiClient.refreshSocketSession({ id }));
        if (state.closed || state.session?.id !== id) {
            return;
        }

        if (!result.success) {
            const { error } = result;
            state.error = error.message;
            state.canReconnect = this.canRecover(error);
            state.params.onError(error.message);
            const { SESSION_NOT_FOUND, SESSION_INVALID } = SOCKET_ERROR;
            if (error.code === SESSION_NOT_FOUND || error.code === SESSION_INVALID) {
                this.closeSocket(state);
                state.session = undefined;
                await this.connect(state);
                return;
            }

            state.socket?.close();
            return;
        }

        state.retries = 0;
        state.session = result.data;
        this.scheduleRenewal(state);
    }

    private reconnect(state: ResourceSubscriptionState<WebSocket>): void {
        if (state.closed || state.canReconnect === false) {
            return;
        }

        clearTimeout(state.reconnectTimer);
        state.retries += 1;
        const delay =
            state.retries <= SocketResourceSubscription.RETRY_LIMIT
                ? state.retries * SocketResourceSubscription.RETRY_INTERVAL_MS
                : SocketResourceSubscription.RECOVERY_INTERVAL_MS;
        state.reconnectTimer = setTimeout(() => {
            state.pending = this.connect(state);
        }, delay);
    }

    private async release(state: ResourceSubscriptionState<WebSocket>): Promise<void> {
        await state.pending;
        await this.deleteSession(state);
    }

    private async deleteSession(state: ResourceSubscriptionState<WebSocket>): Promise<void> {
        const session = state.session;
        state.session = undefined;
        if (session) {
            const { id } = session;
            await this.dependencies.executeApiRequest((apiClient) => apiClient.deleteSocketSession({ id }));
        }
    }

    private closeSocket(state: ResourceSubscriptionState<WebSocket>): void {
        const socket = state.socket;
        state.socket = undefined;
        clearTimeout(state.renewalTimer);
        if (socket) {
            socket.onopen = null;
            socket.onclose = null;
            socket.onmessage = null;
            socket.onerror = null;
            socket.close();
        }
    }

    private canRecover(error: ApiError): boolean {
        const { code, status } = error;
        if (SocketResourceSubscription.RECOVERABLE_ERRORS.has(code)) {
            return true;
        }

        return (
            status !== 401 &&
            status !== 403 &&
            status !== 400 &&
            !code.startsWith("ACL_") &&
            code !== "VALIDATION_FAILED" &&
            code !== "SOCKET_CONFIGURATION_INVALID"
        );
    }
}
