import type OperationContextValue from "../operation/operation-context";
import type { LogLevel, LogService } from "./log-record";

export default interface LogResultsProps {
    readonly revision: number;
    readonly service: LogService;
    readonly date: string;
    readonly level: LogLevel | null;
    readonly event: string;
    readonly executeApiRequest: OperationContextValue["executeApiRequest"];
}
