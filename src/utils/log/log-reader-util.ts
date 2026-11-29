import { createReadStream, type Dirent } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import getLogDirectory from "../../config/environment.ts";
import { LOG_LEVELS } from "../../config/log/log-record.ts";
import type {
    ListLogDatesParams,
    LogPage,
    LogRecord,
    LogService,
    LogValue,
    ReadLogPageParams
} from "../../types/log/log-record.ts";

/**
 * Reads local log dates and records
 *
 * @author HattoriHanzo-Ronin
 */
export default class LogReaderUtil {
    private static readonly LEVELS: readonly string[] = Object.values(LOG_LEVELS);
    private static readonly LOG_PAGE_SIZE = 10;
    private static readonly SERVICE_DIRECTORIES = Object.freeze({
        "main-api": "api-node-express",
        "thumbnail-generator": "thumbnail-generator",
        "router-cpanel-service": "router-cpanel-service"
    } as const satisfies Record<LogService, string>);

    /**
     * Returns the available UTC log dates for a service, newest first
     *
     * @param {LogService} params.service Selected logging service
     * @returns {Promise<string[]>} Log dates in YYYY-MM-DD format
     */
    static async listLogDates(params: ListLogDatesParams): Promise<string[]> {
        const { service } = params;
        const logDirectory = LogReaderUtil.getServiceLogDirectory(service);
        let months: Dirent[];
        try {
            months = await readdir(logDirectory, { withFileTypes: true });
        } catch (error) {
            if (error instanceof Error && "code" in error && error.code === "ENOENT") {
                await stat(dirname(logDirectory));
                return [];
            }

            throw error;
        }

        const dates: string[] = [];

        for (const month of months) {
            if (!month.isDirectory() || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month.name)) {
                continue;
            }

            let files: Dirent[];
            try {
                files = await readdir(join(logDirectory, month.name), { withFileTypes: true });
            } catch (error) {
                if (error instanceof Error && "code" in error && error.code === "ENOENT") {
                    continue;
                }

                throw error;
            }

            for (const file of files) {
                if (!file.isFile() || !file.name.endsWith(".log")) {
                    continue;
                }

                const date = file.name.slice(0, -4);
                if (date.slice(0, 7) === month.name && LogReaderUtil.isLogDate(date)) {
                    dates.push(date);
                }
            }
        }

        return dates.sort().reverse();
    }

    /**
     * Returns up to ten records for a service and UTC date in file order
     *
     * @param {LogService} params.service Selected logging service
     * @param {string} params.date Log date in YYYY-MM-DD format
     * @param {number} [params.page=1] Page number starting at one
     * @returns {Promise<LogPage>} Records and the next page number if more lines exist
     */
    static async readLogPage(params: ReadLogPageParams): Promise<LogPage> {
        const { service, date, page = 1 } = params;
        if (!LogReaderUtil.isLogDate(date)) {
            throw new RangeError("Expected a valid UTC log date in YYYY-MM-DD format");
        }

        const recordsToSkip = (page - 1) * LogReaderUtil.LOG_PAGE_SIZE;
        if (
            !Number.isSafeInteger(page) ||
            page < 1 ||
            !Number.isSafeInteger(recordsToSkip + LogReaderUtil.LOG_PAGE_SIZE)
        ) {
            throw new RangeError("Expected a positive log page number within the safe integer range");
        }

        const path = join(LogReaderUtil.getServiceLogDirectory(service), date.slice(0, 7), `${date}.log`);
        const logFile = { service, date };
        const records: LogRecord[] = [];
        let lineNumber = 0;

        for await (const line of LogReaderUtil.readLogLines(path)) {
            lineNumber += 1;
            if (lineNumber <= recordsToSkip) {
                continue;
            }

            if (records.length === LogReaderUtil.LOG_PAGE_SIZE) {
                return { records, nextPage: page + 1 };
            }

            records.push(LogReaderUtil.parseLogRecord(line, logFile, lineNumber));
        }

        return { records, nextPage: null };
    }

    private static getServiceLogDirectory(service: LogService): string {
        if (typeof service !== "string" || !Object.hasOwn(LogReaderUtil.SERVICE_DIRECTORIES, service)) {
            throw new RangeError("Expected a known log service");
        }

        return join(getLogDirectory(), LogReaderUtil.SERVICE_DIRECTORIES[service]);
    }

    private static isLogDate(date: string): boolean {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return false;
        }

        const time = Date.parse(date);
        return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date;
    }

    private static async *readLogLines(path: string): AsyncGenerator<string, void, unknown> {
        const stream: AsyncIterable<string> = createReadStream(path, { encoding: "utf8" });
        let remainder = "";

        for await (const chunk of stream) {
            const text = `${remainder}${chunk}`;
            let start = 0;
            let end = text.indexOf("\n");

            while (end !== -1) {
                yield text.slice(start, end);
                start = end + 1;
                end = text.indexOf("\n", start);
            }

            remainder = text.slice(start);
        }

        if (remainder) {
            yield remainder;
        }
    }

    private static parseLogRecord(
        line: string,
        logFile: Pick<ReadLogPageParams, "service" | "date">,
        lineNumber: number
    ): LogRecord {
        const { date, service } = logFile;
        let record: LogValue;
        try {
            record = JSON.parse(line);
        } catch {
            throw new SyntaxError(`Invalid log JSON for ${service} on ${date} at line ${lineNumber}`);
        }

        if (!LogReaderUtil.isLogRecord(record, service)) {
            throw new TypeError(`Invalid log record for ${service} on ${date} at line ${lineNumber}`);
        }

        return record;
    }

    private static isLogRecord(record: LogValue, expectedService: LogService): record is LogRecord {
        if (record === null || typeof record !== "object" || Array.isArray(record)) {
            return false;
        }

        const { timestamp, level, service, source, event, message, context } = record;
        return (
            typeof timestamp === "string" &&
            /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|\+00:00)$/.test(timestamp) &&
            LogReaderUtil.isLogDate(timestamp.slice(0, 10)) &&
            Number.isFinite(Date.parse(timestamp)) &&
            typeof level === "string" &&
            LogReaderUtil.LEVELS.includes(level) &&
            service === expectedService &&
            typeof source === "string" &&
            typeof event === "string" &&
            typeof message === "string" &&
            (context === undefined || typeof context === "string")
        );
    }
}
