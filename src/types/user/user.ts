import type USER_ROLES from "../../config/user/user-roles";
import type { ApiError } from "../api/api-response";

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export interface User {
    readonly id: string;
    readonly username: string;
    readonly active: boolean;
    readonly created_at: string;
    readonly updated_at: string | null;
    readonly roles?: readonly UserRole[];
    readonly scope?: readonly UserRole[];
}

export interface UserList {
    readonly users: readonly User[];
    readonly version: string;
}

export interface UserIdParams {
    readonly id: string;
}

export interface UserIdsParams {
    readonly ids: readonly string[];
}

export interface CreateUserRequest {
    readonly username: string;
    readonly password: string;
    readonly active: boolean;
    readonly roles?: readonly UserRole[];
    readonly scope?: readonly UserRole[];
}

export interface UpdateUserRequest extends UserIdParams {
    readonly username?: string;
    readonly password?: string;
    readonly active?: boolean;
    readonly roles?: readonly UserRole[];
    readonly scope?: readonly UserRole[];
}

export interface UserUsernameResult {
    readonly username: string;
}

export interface ChangePasswordRequest {
    readonly currentPassword: string;
    readonly newPassword: string;
}

export type UserChanges = { -readonly [Key in keyof Omit<UpdateUserRequest, "id">]: UpdateUserRequest[Key] };

export interface UserDeletionFailure {
    readonly id: string;
    readonly error: ApiError;
}

export interface UserDeletionResult {
    readonly deletedIds: readonly string[];
    readonly failures: readonly UserDeletionFailure[];
}
