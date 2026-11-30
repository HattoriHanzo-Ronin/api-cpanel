import type { LOG_LEVELS, LOG_SERVICES } from "../../config/log/log-record.ts";

export type LogValue = string | number | boolean | null | LogValue[] | LogObject;
export type LogObject = { [key: string]: LogValue | undefined };

export type LogLevel = (typeof LOG_LEVELS)[keyof typeof LOG_LEVELS];
export type LogService = (typeof LOG_SERVICES)[keyof typeof LOG_SERVICES];

/** A structured entry written by one of the logging services */
export type LogRecord = {
    readonly timestamp: string;
    readonly level: LogLevel;
    readonly service: LogService;
    readonly source: string;
    readonly event: string;
    readonly message: string;
    readonly context?: string;
    readonly error?: LogValue;
};

export type LogErrorObject = LogObject & {
    name?: string;
    message?: string;
    stack?: string;
    cause?: LogValue;
    code?: string | number;
    status?: number;
    details?: LogValue;
    context?: LogValue;
    result?: LogValue;
    custom?: boolean;
};

export interface ListLogDatesParams {
    readonly service: LogService;
}

export interface LogFileParams extends ListLogDatesParams {
    readonly date: string;
}

/** Identifies the requested page, filter, and previously read version */
export interface ReadLogPageParams extends LogFileParams {
    readonly page?: number;
    readonly level?: LogLevel;
    readonly knownVersion?: string;
}

/** A page of log records and its pagination information */
export interface LogPage {
    readonly records: readonly LogRecord[];
    readonly nextPage: number | null;
    readonly totalPages: number;
}

/** A log page with the opaque version used to check for changes */
export interface VersionedLogPage extends LogPage {
    readonly version: string;
}
