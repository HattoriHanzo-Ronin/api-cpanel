import type { LogSubscriptionParams } from "../../types/log/log-subscription";

/**
 * Log change notification lifecycle
 *
 * @author HattoriHanzo-Ronin
 */
export default interface LogSubscription {
    /**
     * Starts notifications for a logging service
     *
     * @param params.service Selected service
     * @param params.onChange Visible resources invalidation callback
     * @param params.onError Notification connection status callback
     */
    start(params: LogSubscriptionParams): void;

    /**
     * Restarts the most recent subscription after an interrupted logout
     */
    restart(): void;

    /**
     * Pauses updates while logout completes
     *
     * @returns Session cleanup completion
     */
    pause(): Promise<void>;

    /**
     * Closes the connection and releases its API session
     *
     * @returns Session cleanup completion
     */
    stop(): Promise<void>;
}
