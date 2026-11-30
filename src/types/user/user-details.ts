import type { User } from "./user";

export interface UserDetailsActions {
    readonly updateUser: (user: User) => void;
    readonly removeUsers: (userIds: readonly string[]) => void;
}

/** User data and actions shared by the list and its details route */
export interface UserDetailsContext extends UserDetailsActions {
    readonly users: readonly User[] | undefined;
}

export interface UserDetailsFormProps extends UserDetailsActions {
    readonly user: User;
}

export type UserDraft = Pick<User, "name" | "email" | "role" | "active">;
