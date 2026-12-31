import type { SessionUser } from "../../../src/types/auth/session.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { User } from "../../../src/types/user/user.ts";
import UserFormUtils from "../../../src/utils/user/user-form-utils.ts";

const SUPER_ADMIN: SessionUser = { id: "self", username: "owner", roles: ["ADMIN", "FTP"], scope: ["ADMIN", "FTP"] };
const LIMITED_ADMIN: SessionUser = { id: "limited", username: "limited", roles: ["ADMIN"], scope: ["FTP", "NET"] };
const USER: User = {
    id: "self",
    username: "owner",
    active: true,
    created_at: "2026-12-30T00:00:00Z",
    updated_at: null,
    roles: ["ADMIN", "FTP"],
    scope: ["ADMIN", "FTP"]
};

test("identifies administrator capabilities from roles and scope rather than username", () => {
    assert.equal(UserFormUtils.isSuperAdministrator(SUPER_ADMIN), true);
    assert.equal(UserFormUtils.isSuperAdministrator(LIMITED_ADMIN), false);
    assert.equal(UserFormUtils.isAdministrator(LIMITED_ADMIN), true);
    assert.equal(UserFormUtils.isSuperAdministrator({ id: "test", username: "admin", roles: ["ADMIN"] }), false);
    assert.equal(
        UserFormUtils.isSuperAdministrator({ id: "test", username: "operator", roles: ["FTP"], scope: ["ADMIN"] }),
        false
    );
    assert.equal(UserFormUtils.isAdministrator(null), false);
});

test("limited administrators omit all ACL fields when creating users", () => {
    const draft = {
        ...UserFormUtils.createDraft(),
        username: " operator ",
        password: " ExamplePass123! ",
        roles: ["ADMIN"] as const,
        scope: ["ADMIN"] as const
    };
    assert.deepEqual(UserFormUtils.createRequest({ draft, sessionUser: LIMITED_ADMIN }), {
        username: "operator",
        password: "ExamplePass123!",
        active: true
    });
});

test("superadministrators create complete ACL and omit scope for functional roles", () => {
    const draft = {
        ...UserFormUtils.createDraft(),
        username: "operator",
        password: "ExamplePass123!",
        roles: ["ADMIN", "NET"] as const,
        scope: ["NET"] as const
    };
    assert.deepEqual(UserFormUtils.createRequest({ draft, sessionUser: SUPER_ADMIN }), {
        username: "operator",
        password: "ExamplePass123!",
        active: true,
        roles: ["ADMIN", "NET"],
        scope: ["NET"]
    });
    const functional = UserFormUtils.createRequest({ draft: { ...draft, roles: ["FTP"] }, sessionUser: SUPER_ADMIN });
    assert.deepEqual(functional.roles, ["FTP"]);
    assert.equal("scope" in functional, false);
});

test("self editing sends ACL changes while omitting active and general password", () => {
    const draft = {
        ...UserFormUtils.createDraft(USER),
        active: false,
        password: "AnotherPass456!",
        roles: ["ADMIN", "FTP", "NET"] as const,
        scope: ["ADMIN", "NET"] as const
    };
    assert.deepEqual(UserFormUtils.updateRequest({ original: USER, draft, sessionUser: SUPER_ADMIN }), {
        id: "self",
        roles: ["ADMIN", "FTP", "NET"],
        scope: ["ADMIN", "NET"]
    });
});

test("scope-only editing omits roles and unrelated fields", () => {
    const draft = { ...UserFormUtils.createDraft(USER), scope: ["ADMIN", "NET"] as const };
    assert.deepEqual(UserFormUtils.updateRequest({ original: USER, draft, sessionUser: SUPER_ADMIN }), {
        id: "self",
        scope: ["ADMIN", "NET"]
    });
});

test("removing ADMIN from another account omits scope", () => {
    const original = { ...USER, id: "other" };
    const draft = { ...UserFormUtils.createDraft(original), roles: ["FTP", "NET"] as const };
    assert.deepEqual(UserFormUtils.updateRequest({ original, draft, sessionUser: SUPER_ADMIN }), {
        id: "other",
        roles: ["FTP", "NET"]
    });
});

test("hidden ACL is preserved and limited administrators send only intended basic changes", () => {
    const original: User = {
        id: "other",
        username: "operator",
        active: true,
        created_at: USER.created_at,
        updated_at: null
    };
    const draft = {
        ...UserFormUtils.createDraft(original),
        username: "renamed",
        password: "AnotherPass456!",
        active: false,
        roles: ["ADMIN"] as const,
        scope: ["ADMIN"] as const
    };
    assert.deepEqual(UserFormUtils.updateRequest({ original, draft, sessionUser: LIMITED_ADMIN }), {
        id: "other",
        username: "renamed",
        active: false,
        password: "AnotherPass456!"
    });
});

test("unchanged ACL order and empty passwords do not create a request", () => {
    const draft = {
        ...UserFormUtils.createDraft(USER),
        roles: ["FTP", "ADMIN"] as const,
        scope: ["FTP", "ADMIN"] as const,
        password: "   "
    };
    assert.equal(UserFormUtils.updateRequest({ original: USER, draft, sessionUser: SUPER_ADMIN }), undefined);
});

test("API validation maps nested ACL fields, object details and business failures to inputs", () => {
    assert.deepEqual(
        UserFormUtils.fieldErrors({
            code: "VALIDATION_FAILED",
            message: "Invalid",
            details: [
                { field: "roles.0", message: "Invalid role" },
                { field: "scope", message: "Required scope" },
                { message: "Other issue" }
            ]
        }),
        { roles: "Invalid role", scope: "Required scope" }
    );
    assert.deepEqual(
        UserFormUtils.fieldErrors({
            code: "VALIDATION_FAILED",
            message: "Invalid",
            details: { field: "username", message: "Invalid username" }
        }),
        { username: "Invalid username" }
    );
    assert.deepEqual(UserFormUtils.fieldErrors({ code: "USER_USERNAME_ALREADY_EXISTS", message: "Occupied" }), {
        username: "Occupied"
    });
    assert.deepEqual(UserFormUtils.fieldErrors({ code: "USER_INCORRECT_PASSWORD", message: "Incorrect" }), {
        currentPassword: "Incorrect"
    });
});

test("profile drafts use session identity without inventing administrative details", () => {
    const account: SessionUser = { id: "profile", username: "operator", roles: ["FTP"] };
    assert.equal(UserFormUtils.hasDetails(account), false);
    assert.equal(UserFormUtils.hasDetails(USER), true);
    const draft = {
        ...UserFormUtils.createDraft(account),
        username: "renamed",
        password: "AnotherPass456!",
        active: false,
        roles: ["ADMIN"] as const,
        scope: ["ADMIN"] as const
    };
    assert.deepEqual(UserFormUtils.updateRequest({ original: account, draft, sessionUser: account }), {
        id: "profile",
        username: "renamed"
    });
});

test("limited administrators can submit only their own username through the shared profile form", () => {
    const draft = {
        ...UserFormUtils.createDraft(LIMITED_ADMIN),
        username: "renamed_admin",
        active: false,
        password: "AnotherPass456!"
    };
    assert.deepEqual(UserFormUtils.updateRequest({ original: LIMITED_ADMIN, draft, sessionUser: LIMITED_ADMIN }), {
        id: LIMITED_ADMIN.id,
        username: "renamed_admin"
    });
});
