import type ApiClient from "../../utils/api/api-client";
import type AppContextValue from "../app/app-context";

export default interface AuthManagerDependencies {
    readonly apiClient: ApiClient;
    readonly setIsAuthenticated: AppContextValue["setIsAuthenticated"];
    readonly setUser: AppContextValue["setUser"];
}
