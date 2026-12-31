import type { UserRole } from "../user/user";
import type { ApiError } from "../api/api-response";

export interface SessionUser extends Readonly<Record<string, unknown>> {
    readonly id: string;
    readonly username: string;
    readonly roles: readonly UserRole[];
    readonly scope?: readonly UserRole[];
}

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
