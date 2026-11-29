import { createContext, useContext } from "react";
import type { OperationContextValue, OperationProviderProps } from "../types/operation/operation-context";

const OPERATION_CONTEXT = createContext<OperationContextValue | undefined>(undefined);

export function useOperationContext(): OperationContextValue | undefined {
    return useContext(OPERATION_CONTEXT);
}

export default function OperationProvider(props: OperationProviderProps) {
    const { children, operations } = props;

    return <OPERATION_CONTEXT.Provider value={operations}>{children}</OPERATION_CONTEXT.Provider>;
}
