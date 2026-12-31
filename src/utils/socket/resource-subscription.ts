import type { ResourceSubscriptionParams } from "../../types/socket/resource-subscription";

/**
 * Resource change notification lifecycle
 *
 * @author HattoriHanzo-Ronin
 */
export default interface ResourceSubscription {
    /**
     * Starts notifications for an authorized resource
     *
     * @param params.entity Resource entity
     * @param params.service Selected service for log notifications
     * @param params.onChange Visible resources invalidation callback
     * @param params.onError Notification connection status callback
     */
    start(params: ResourceSubscriptionParams): void;

    /**
     * Restarts the most recent paused subscription
     */
    restart(): void;

    /**
     * Pauses updates while authentication state changes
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
