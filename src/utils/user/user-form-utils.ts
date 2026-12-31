import USER_ROLES from "../../config/user/user-roles.ts";
import USER_ERROR from "../../config/user/user-error.ts";
import type { ApiError } from "../../types/api/api-response.ts";
import type { SessionUser } from "../../types/auth/session.ts";
import type { CreateUserRequest, UpdateUserRequest, User, UserChanges } from "../../types/user/user.ts";
import type {
    UserCreateParams,
    UserFormAccount,
    UserDraft,
    UserRoleSelectionParams,
    UserUpdateParams
} from "../../types/user/user-form.ts";

/**
 * User form permissions and partial request construction
 *
 * @author HattoriHanzo-Ronin
 */
export default class UserFormUtils {
    private static readonly ADMIN = USER_ROLES.ADMIN;

    /**
     * Returns whether the session has the administration role
     *
     * @param sessionUser Complete authenticated identity
     * @returns Administration role membership
     */
    static isAdministrator(sessionUser: SessionUser | null): boolean {
        const { roles } = sessionUser ?? {};
        return roles?.includes(UserFormUtils.ADMIN) ?? false;
    }

    /**
     * Returns whether the session can manage user ACL
     *
     * @param sessionUser Complete authenticated identity
     * @returns Superadministrator access
     */
    static isSuperAdministrator(sessionUser: SessionUser | null): boolean {
        return (
            UserFormUtils.isAdministrator(sessionUser) && (sessionUser?.scope?.includes(UserFormUtils.ADMIN) ?? false)
        );
    }

    /**
     * Returns editable values without exposing a stored password
     *
     * @param user Complete administrative user or authenticated identity
     * @returns Form draft
     */
    static createDraft(user?: UserFormAccount): UserDraft {
        const { username = "", roles = [], scope = [] } = user ?? {};
        const active = user && UserFormUtils.hasDetails(user) ? user.active : true;
        return { username, password: "", active, roles, scope };
    }

    /**
     * Returns whether an account includes complete administrative details
     *
     * @param user Complete administrative user or authenticated identity
     * @returns Administrative details availability
     */
    static hasDetails(user: UserFormAccount): user is User {
        const { active, created_at, updated_at } = user;
        return (
            typeof active === "boolean" &&
            typeof created_at === "string" &&
            (updated_at === null || typeof updated_at === "string")
        );
    }

    /**
     * Returns a creation request respecting ACL visibility
     *
     * @param params.draft Complete form draft
     * @param params.sessionUser Complete authenticated identity
     * @returns User creation request
     */
    static createRequest(params: UserCreateParams): CreateUserRequest {
        const { draft, sessionUser } = params;
        const { username, password, active, roles, scope } = draft;
        if (!UserFormUtils.isSuperAdministrator(sessionUser)) {
            return { username: username.trim(), password: password.trim(), active };
        }

        return {
            username: username.trim(),
            password: password.trim(),
            active,
            roles,
            ...(roles.includes(UserFormUtils.ADMIN) ? { scope } : {})
        };
    }

    /**
     * Returns only intended changes and required ACL companions
     *
     * @param params.original Complete original account snapshot
     * @param params.draft Complete form draft
     * @param params.sessionUser Complete authenticated identity
     * @returns Partial update, or undefined when unchanged
     */
    static updateRequest(params: UserUpdateParams): UpdateUserRequest | undefined {
        const { original, draft, sessionUser } = params;
        const { id, username, roles, scope } = original;
        const ownAccount = sessionUser?.id === id;
        const changes: UserChanges = {};
        if (draft.username.trim() !== username) {
            changes.username = draft.username.trim();
        }

        if (!ownAccount && UserFormUtils.hasDetails(original) && draft.active !== original.active) {
            changes.active = draft.active;
        }

        if (!ownAccount && draft.password.trim()) {
            changes.password = draft.password.trim();
        }

        if (UserFormUtils.isSuperAdministrator(sessionUser)) {
            const rolesChanged = !UserFormUtils.sameValues(draft.roles, roles ?? []);
            const scopeChanged = !UserFormUtils.sameValues(draft.scope, scope ?? []);
            if (rolesChanged) {
                changes.roles = draft.roles;
            }

            if (draft.roles.includes(UserFormUtils.ADMIN) && (rolesChanged || scopeChanged)) {
                changes.scope = draft.scope;
            }
        }

        return Object.keys(changes).length === 0 ? undefined : { id, ...changes };
    }

    /**
     * Returns a unique role selection after a checkbox change
     *
     * @param params.values Current complete selection
     * @param params.role Changed role
     * @param params.checked Checkbox value
     * @returns Updated selection
     */
    static selectRole(params: UserRoleSelectionParams): UserDraft["roles"] {
        const { values, role, checked } = params;
        return checked ? [...new Set([...values, role])] : values.filter((value) => value !== role);
    }

    /**
     * Returns form messages grouped by the API field path
     *
     * @param error Complete API failure
     * @returns Field validation messages
     */
    static fieldErrors(error: ApiError): Readonly<Record<string, string>> {
        const { code, message, details } = error;
        const { USERNAME_ALREADY_EXISTS, INCORRECT_PASSWORD } = USER_ERROR;
        const errors: Record<string, string> = {};
        if (code === USERNAME_ALREADY_EXISTS) {
            errors.username = message;
        }

        for (const { field, message: detailMessage } of Array.isArray(details) ? details : details ? [details] : []) {
            if (field) {
                const key = field.split(".")[0];
                errors[key] = errors[key] ? `${errors[key]} ${detailMessage}` : detailMessage;
            }
        }

        if (code === INCORRECT_PASSWORD) {
            errors.currentPassword = message;
        }

        return errors;
    }

    private static sameValues(first: readonly string[], second: readonly string[]): boolean {
        return first.length === second.length && first.every((value) => second.includes(value));
    }
}
