import type USER_ROLES from "../../config/user/user-roles";

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

/** A user displayed in the administration area */
export interface User {
    readonly id: string;
    readonly name: string;
    readonly email: string;
    readonly role: UserRole;
    readonly active: boolean;
    readonly createdAt: string;
}
