import type { OperationEntity } from "../operation/operation-record";
import type { SocketSession } from "./socket-session";
import type OperationContextValue from "../operation/operation-context";
import type { LogService } from "../log/log-record";

interface ResourceSubscriptionCallbacks {
    readonly onChange: () => void;
    readonly onError: (message: string | null) => void;
}

export type ResourceSubscriptionParams = ResourceSubscriptionCallbacks &
    ({ readonly entity: "logs"; readonly service: LogService } | { readonly entity: "users" | OperationEntity });

export interface ResourceSubscriptionDependencies<Socket> {
    readonly executeApiRequest: OperationContextValue["executeApiRequest"];
    readonly createSocket: (url: string) => Socket;
}

export interface ResourceSubscriptionState<Socket> {
    readonly params: ResourceSubscriptionParams;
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
