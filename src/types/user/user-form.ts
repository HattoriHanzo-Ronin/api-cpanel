import type { User, UserRole } from "./user";
import type { SessionUser } from "../auth/session";

export type UserFormAccount = User | SessionUser;

export interface UserFormProps {
    readonly user?: UserFormAccount;
    readonly onSaved: () => Promise<void>;
    readonly onCancel?: () => void;
    readonly onDelete?: () => void;
}

export interface UserDraft {
    readonly username: string;
    readonly password: string;
    readonly active: boolean;
    readonly roles: readonly UserRole[];
    readonly scope: readonly UserRole[];
}

export interface UserUpdateParams {
    readonly original: UserFormAccount;
    readonly draft: UserDraft;
    readonly sessionUser: SessionUser | null;
}

export interface UserCreateParams {
    readonly draft: UserDraft;
    readonly sessionUser: SessionUser | null;
}

export interface UserRoleSelectionParams {
    readonly values: readonly UserRole[];
    readonly role: UserRole;
    readonly checked: boolean;
}

export interface OwnPasswordFormProps {
    readonly enabled: boolean;
}
