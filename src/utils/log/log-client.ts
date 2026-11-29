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
    listLogDates(params: ListLogDatesParams) {
        return LogClient.request<string[]>(new URLSearchParams({ service: params.service }));
    }

    /**
     * Returns a page of records for a service and date
     * @param {LogService} params.service Selected logging service
     * @param {string} params.date UTC log date
     * @param {number} [params.page] Page number starting at one
     * @returns {Promise<LogPage>} Records and the next page, if available
     */
    readLogPage(params: ReadLogPageParams) {
        const { service, date, page = 1 } = params;
        return LogClient.request<LogPage>(new URLSearchParams({ service, date, page: String(page) }));
    }

    private static async request<Result>(query: URLSearchParams): Promise<Result> {
        const response = await fetch(`${import.meta.env.BASE_URL}${LOG_API_PATH}?${query}`, {
            headers: { Accept: "application/json" }
        });

        if (!response.ok) {
            throw new Error(`Log request failed with status ${response.status}`);
        }

        return response.json();
    }
}
