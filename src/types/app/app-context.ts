import type { Dispatch, SetStateAction } from "react";
import type { SessionUser } from "../auth/session";

export default interface AppContextValue {
    readonly isAuthenticated: boolean;
    readonly setIsAuthenticated: Dispatch<SetStateAction<boolean>>;
    readonly user: SessionUser | null;
    readonly setUser: Dispatch<SetStateAction<SessionUser | null>>;
    readonly isRestoring: boolean;
    readonly setIsRestoring: Dispatch<SetStateAction<boolean>>;
    readonly error: string | null;
    readonly setError: Dispatch<SetStateAction<string | null>>;
}
