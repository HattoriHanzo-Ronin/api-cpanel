import type { LogLevel } from "./log-record.ts";

/** Position and ordering data for a matching line in the log file */
export default interface IndexedLogLine {
    readonly offset: number;
    readonly length: number;
    readonly lineNumber: number;
    readonly timestamp: string;
    readonly level: LogLevel;
}
