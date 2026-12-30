import type { ApiError } from "../api/api-response";

export type SessionUser = Readonly<Record<string, unknown>>;

export interface LoginCredentials {
    readonly username: string;
    readonly password: string;
}

export interface LoginResponse {
    readonly user: SessionUser;
}

/** Login outcome with the API failure available to the form */
export type LoginResult = { readonly success: true } | { readonly success: false; readonly error: ApiError };

/** Session restoration outcome, including an error when renewal was attempted */
export type SessionRestoreResult = { readonly success: true } | { readonly success: false; readonly error?: ApiError };

export interface SessionRestoreParams {
    readonly requestRevision?: number;
}

export interface CsrfToken {
    readonly token: string;
    readonly headerName: string;
    readonly parameterName: string;
}
