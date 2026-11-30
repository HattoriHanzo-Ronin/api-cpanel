import type { Dirent } from "node:fs";
import { open, readdir, stat, type FileHandle } from "node:fs/promises";
import { dirname, join } from "node:path";
import getLogDirectory from "../../config/environment.ts";
import { LOG_LEVELS } from "../../config/log/log-record.ts";
import type IndexedLogLine from "../../types/log/indexed-log-line.ts";
import type {
    ListLogDatesParams,
    LogFileParams,
    LogLevel,
    LogRecord,
    LogService,
    LogValue,
    ReadLogPageParams,
    VersionedLogPage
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
     * Returns up to ten records for a service and UTC date, newest first
     *
     * @param {LogService} params.service Selected logging service
     * @param {string} params.date Log date in YYYY-MM-DD format
     * @param {number} [params.page=1] Page number starting at one
     * @param {LogLevel} [params.level] Level to include
     * @param {string} [params.knownVersion] Previously read page version
     * @returns {Promise<VersionedLogPage | null>} Page data, or null when unchanged
     */
    static async readLogPage(params: ReadLogPageParams): Promise<VersionedLogPage | null> {
        const { service, date, page = 1, level, knownVersion } = params;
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

        if (level !== undefined && !LogReaderUtil.LEVELS.includes(level)) {
            throw new RangeError("Expected a known log level");
        }

        const path = join(LogReaderUtil.getServiceLogDirectory(service), date.slice(0, 7), `${date}.log`);
        const file = await open(path);
        try {
            const { ino, size, mtimeMs } = await file.stat();
            const version = `${service}:${date}:${page}:${level ?? "all"}:${ino}:${size}:${mtimeMs}`;
            if (knownVersion === version) {
                return null;
            }

            const logFile: LogFileParams = { service, date };
            const matchingLines = await LogReaderUtil.indexMatchingLines(file, size, logFile, level);
            const totalPages = Math.ceil(matchingLines.length / LogReaderUtil.LOG_PAGE_SIZE);
            matchingLines.sort(function compareLines(first, second) {
                return second.timestamp.localeCompare(first.timestamp) || second.lineNumber - first.lineNumber;
            });

            const pageLines = matchingLines.slice(recordsToSkip, recordsToSkip + LogReaderUtil.LOG_PAGE_SIZE);
            const records: LogRecord[] = [];
            for (const line of pageLines) {
                records.push(await LogReaderUtil.readIndexedRecord(file, line, logFile));
            }

            return { records, totalPages, nextPage: page < totalPages ? page + 1 : null, version };
        } finally {
            await file.close();
        }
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

    /** Indexes matching lines by byte position without retaining their records */
    private static async indexMatchingLines(
        file: FileHandle,
        size: number,
        logFile: LogFileParams,
        level?: LogLevel
    ): Promise<IndexedLogLine[]> {
        const matchingLines: IndexedLogLine[] = [];
        let offset = 0;
        let lineNumber = 0;

        for await (const line of LogReaderUtil.readLogLines(file, size)) {
            lineNumber += 1;
            const { timestamp, level: recordLevel } = LogReaderUtil.parseLogRecord(
                line.toString("utf8"),
                logFile,
                lineNumber
            );
            if (level === undefined || recordLevel === level) {
                matchingLines.push({
                    offset,
                    length: line.length,
                    lineNumber,
                    timestamp: LogReaderUtil.getSortTimestamp(timestamp),
                    level: recordLevel
                });
            }

            offset += line.length + 1;
        }

        return matchingLines;
    }

    /** Reads a selected line at its byte position and checks its indexed timestamp and level */
    private static async readIndexedRecord(
        file: FileHandle,
        line: IndexedLogLine,
        logFile: LogFileParams
    ): Promise<LogRecord> {
        const { offset, length, lineNumber, timestamp, level } = line;
        const buffer = Buffer.alloc(length);
        let bytesRead = 0;

        while (bytesRead < length) {
            const { bytesRead: chunkSize } = await file.read(buffer, bytesRead, length - bytesRead, offset + bytesRead);
            if (chunkSize === 0) {
                throw new Error("Log file changed while reading the selected page");
            }

            bytesRead += chunkSize;
        }

        const record = LogReaderUtil.parseLogRecord(buffer.toString("utf8"), logFile, lineNumber);
        if (LogReaderUtil.getSortTimestamp(record.timestamp) !== timestamp || record.level !== level) {
            throw new Error("Log file changed while reading the selected page");
        }

        return record;
    }

    private static getSortTimestamp(timestamp: string): string {
        return timestamp.replace(/(?:Z|\+00:00)$/, "");
    }

    private static async *readLogLines(file: FileHandle, size: number): AsyncGenerator<Buffer, void, unknown> {
        if (size === 0) {
            return;
        }

        const stream: AsyncIterable<Buffer> = file.createReadStream({
            start: 0,
            end: size - 1,
            autoClose: false
        });
        let remainder: Buffer | undefined;

        for await (const chunk of stream) {
            const data = remainder ? Buffer.concat([remainder, chunk]) : chunk;
            let start = 0;
            let end = data.indexOf("\n");

            while (end !== -1) {
                yield data.subarray(start, end);
                start = end + 1;
                end = data.indexOf("\n", start);
            }

            remainder = start < data.length ? data.subarray(start) : undefined;
        }

        if (remainder) {
            yield remainder;
        }
    }

    private static parseLogRecord(line: string, logFile: LogFileParams, lineNumber: number): LogRecord {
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
