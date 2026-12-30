import { createContext, useContext, useState, type PropsWithChildren } from "react";
import type AppContextValue from "../types/app/app-context";
import type { SessionUser } from "../types/auth/session";

const APP_CONTEXT = createContext<AppContextValue | undefined>(undefined);

export function useAppContext(): AppContextValue {
    return useContext(APP_CONTEXT)!;
}

export default function AppContextProvider(props: PropsWithChildren) {
    const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
    const [user, setUser] = useState<SessionUser | null>(null);
    const [isRestoring, setIsRestoring] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const contextValue: AppContextValue = {
        isAuthenticated,
        setIsAuthenticated,
        user,
        setUser,
        isRestoring,
        setIsRestoring,
        error,
        setError
    };

    return <APP_CONTEXT.Provider value={contextValue}>{props.children}</APP_CONTEXT.Provider>;
}
