import type { SocketSession } from "../socket/socket-session";
import type OperationContextValue from "../operation/operation-context";
import type { LogService } from "./log-record";

export interface LogSubscriptionParams {
    readonly service: LogService;
    readonly onChange: () => void;
    readonly onError: (message: string | null) => void;
}

export interface LogSubscriptionDependencies<Socket> {
    readonly executeApiRequest: OperationContextValue["executeApiRequest"];
    readonly createSocket: (url: string) => Socket;
}

export interface LogSubscriptionState<Socket> {
    readonly params: LogSubscriptionParams;
    closed: boolean;
    retries: number;
    session?: SocketSession;
    socket?: Socket;
    pending?: Promise<void>;
    renewalTimer?: ReturnType<typeof setTimeout>;
    reconnectTimer?: ReturnType<typeof setTimeout>;
    version?: string;
    error?: string;
    canReconnect?: boolean;
}
