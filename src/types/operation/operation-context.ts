import type { PropsWithChildren } from "react";
import type { ListLogDatesParams, LogPage, ReadLogPageParams } from "../log/log-record";

/** Shared operations for browsing local log records */
export interface OperationContextValue {
    readonly listLogDates: (params: ListLogDatesParams) => Promise<string[]>;
    readonly readLogPage: (params: ReadLogPageParams) => Promise<LogPage>;
}

export type OperationProviderProps = PropsWithChildren<{ readonly operations: OperationContextValue }>;
