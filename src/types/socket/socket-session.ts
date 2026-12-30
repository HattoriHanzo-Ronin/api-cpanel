export interface SocketSession {
    readonly id: string;
    readonly expiresAt: string;
}

export interface SocketSessionParams {
    readonly id: string;
}
