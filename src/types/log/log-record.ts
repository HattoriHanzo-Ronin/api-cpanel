import type { LOG_LEVELS, LOG_SERVICES } from "../../config/log/log-record.ts";

export type LogValue = string | number | boolean | null | LogValue[] | LogObject;
export type LogObject = { [key: string]: LogValue };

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

export interface ListLogDatesParams {
    readonly service: LogService;
}

/** Identifies the requested page, filter, and previously read version */
export interface ReadLogPageParams extends ListLogDatesParams {
    readonly date: string;
    readonly page?: number;
    readonly level?: LogLevel;
    readonly event?: string;
    readonly knownVersion?: string;
}

/** A page of log records and its pagination information */
export interface LogPage {
    readonly records: readonly LogRecord[];
    readonly nextPage: number | null;
    readonly totalPages: number;
}

export interface LogDate {
    readonly date: string;
    readonly events: readonly string[];
}

/** Daily event catalog with the opaque version of the service files */
export interface LogDates {
    readonly dates: readonly LogDate[];
    readonly dataVersion: string;
}

/** A log page with separate opaque query and service versions */
export interface VersionedLogPage extends LogPage {
    readonly version: string;
    readonly dataVersion: string;
}
