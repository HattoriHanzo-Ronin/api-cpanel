import LOG_API_PATH from "../../config/log/log-api-path";
import type { ListLogDatesParams, LogPage, ReadLogPageParams } from "../../types/log/log-record";
import type { OperationContextValue } from "../../types/operation/operation-context";

/**
 * Reads local logs through the application's HTTP endpoint
 *
 * @author HattoriHanzo-Ronin
 */
export default class LogClient implements OperationContextValue {
    /**
     * Returns available dates for a logging service
     * @param {LogService} params.service Selected logging service
     * @returns {Promise<string[]>} Available UTC dates
     */
    async listLogDates(params: ListLogDatesParams) {
        const response = await LogClient.request(new URLSearchParams({ service: params.service }));
        const dates: string[] = await response.json();
        return dates;
    }

    /**
     * Returns a page of records for a service and date
     * @param {LogService} params.service Selected logging service
     * @param {string} params.date UTC log date
     * @param {number} [params.page] Page number starting at one
     * @param {LogLevel} [params.level] Level to include
     * @param {string} [params.knownVersion] Previously read page version
     * @returns {Promise<VersionedLogPage | null>} Page data, or null when unchanged
     */
    async readLogPage(params: ReadLogPageParams) {
        const { service, date, page = 1, level, knownVersion } = params;
        const query = new URLSearchParams({ service, date, page: String(page) });
        if (level !== undefined) {
            query.set("level", level);
        }

        const response = await LogClient.request(query, knownVersion);
        if (response.status === 304) {
            return null;
        }

        const version = response.headers.get("ETag");
        if (version === null) {
            throw new Error("Log page response is missing its version");
        }

        const logPage: LogPage = await response.json();
        return { ...logPage, version };
    }

    private static async request(query: URLSearchParams, knownVersion?: string): Promise<Response> {
        const headers = new Headers({ Accept: "application/json" });
        if (knownVersion !== undefined) {
            headers.set("If-None-Match", knownVersion);
        }

        const response = await fetch(`${import.meta.env.BASE_URL}${LOG_API_PATH}?${query}`, { headers });
        if (!response.ok && !(knownVersion !== undefined && response.status === 304)) {
            throw new Error(`Log request failed with status ${response.status}`);
        }

        return response;
    }
}
