import { useState, type SubmitEvent } from "react";
import { useAppContext } from "./app-context-provider";
import { useOperationContext } from "./operation-provider";
import USER_ROLES from "../config/user/user-roles";
import type { OwnPasswordFormProps, UserDraft, UserFormAccount, UserFormProps } from "../types/user/user-form";
import UserFormUtils from "../utils/user/user-form-utils";

const ROLES = Object.values(USER_ROLES);
const { ADMIN } = USER_ROLES;
const DATE_FORMATTER = new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "UTC"
});

function FieldMessage(props: { readonly field: string; readonly message?: string }) {
    const { field, message } = props;
    return message ? (
        <p className="user-field-error" id={`user-${field}-error`}>
            {message}
        </p>
    ) : null;
}

function OwnPasswordForm(props: OwnPasswordFormProps) {
    const { enabled } = props;
    const { executeApiRequest } = useOperationContext();
    const [currentPassword, setCurrentPassword] = useState<string>("");
    const [newPassword, setNewPassword] = useState<string>("");
    const [pending, setPending] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [fields, setFields] = useState<Readonly<Record<string, string>>>({});
    const [saved, setSaved] = useState<boolean>(false);

    async function changePassword(event: SubmitEvent<HTMLFormElement>): Promise<void> {
        event.preventDefault();
        if (pending || !enabled) {
            return;
        }

        setPending(true);
        setError(null);
        setFields({});
        setSaved(false);
        try {
            const result = await executeApiRequest(function changePasswordRequest(client) {
                return client.changeOwnPassword({
                    currentPassword: currentPassword.trim(),
                    newPassword: newPassword.trim()
                });
            });
            if (!result.success) {
                setError(result.error.message);
                setFields(UserFormUtils.fieldErrors(result.error));
                return;
            }

            setCurrentPassword("");
            setNewPassword("");
            setSaved(true);
        } finally {
            setPending(false);
        }
    }

    return (
        <form
            className="user-password-form"
            onSubmit={(event) => {
                void changePassword(event);
            }}
        >
            <h2>Cambiar mi contraseña</h2>
            <div className="users-panel user-details-fields">
                <div className="user-detail-field">
                    <label htmlFor="user-currentPassword">Contraseña actual</label>
                    <input
                        id="user-currentPassword"
                        type="password"
                        autoComplete="current-password"
                        required
                        minLength={12}
                        maxLength={128}
                        disabled={pending || !enabled}
                        value={currentPassword}
                        aria-invalid={Boolean(fields.currentPassword)}
                        aria-describedby={fields.currentPassword ? "user-currentPassword-error" : undefined}
                        onChange={({ currentTarget }) => setCurrentPassword(currentTarget.value)}
                    />
                    <FieldMessage field="currentPassword" message={fields.currentPassword} />
                </div>
                <div className="user-detail-field">
                    <label htmlFor="user-newPassword">Nueva contraseña</label>
                    <input
                        id="user-newPassword"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={12}
                        maxLength={128}
                        disabled={pending || !enabled}
                        value={newPassword}
                        aria-invalid={Boolean(fields.newPassword)}
                        aria-describedby={fields.newPassword ? "user-newPassword-error" : undefined}
                        onChange={({ currentTarget }) => setNewPassword(currentTarget.value)}
                    />
                    <FieldMessage field="newPassword" message={fields.newPassword} />
                </div>
            </div>
            {error && <p role="alert">{error}</p>}
            {saved && <p role="status">Contraseña actualizada.</p>}
            <div className="user-details-actions">
                <button className="user-action" type="submit" disabled={pending || !enabled}>
                    {pending ? "Guardando…" : "Cambiar contraseña"}
                </button>
            </div>
        </form>
    );
}

export default function UserForm(props: UserFormProps) {
    const { user, onSaved, onCancel, onDelete } = props;
    const { user: sessionUser } = useAppContext();
    const { executeApiRequest } = useOperationContext();
    const [draft, setDraft] = useState<UserDraft | undefined>(() => (user ? undefined : UserFormUtils.createDraft()));
    const [original, setOriginal] = useState<UserFormAccount | undefined>(user);
    const [pending, setPending] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [fields, setFields] = useState<Readonly<Record<string, string>>>({});
    const details = user && UserFormUtils.hasDetails(user) ? user : undefined;
    const creating = user === undefined;
    const editing = creating || draft !== undefined;
    const ownAccount = user !== undefined && sessionUser?.id === user.id;
    const canEditAcl = UserFormUtils.isSuperAdministrator(sessionUser);
    const values = draft ?? UserFormUtils.createDraft(user);
    const { username, password, active, roles, scope } = values;
    const canEdit = editing && !pending;

    function updateDraft(changes: Partial<UserDraft>): void {
        setDraft((current) => ({ ...(current ?? UserFormUtils.createDraft(user)), ...changes }));
    }

    function startEditing(): void {
        setOriginal(user);
        setDraft(UserFormUtils.createDraft(user));
        setFields({});
        setError(null);
        setNotice(null);
    }

    async function saveUser(event: SubmitEvent<HTMLFormElement>): Promise<void> {
        event.preventDefault();
        if (!draft || pending) {
            return;
        }

        setError(null);
        setNotice(null);
        setFields({});
        if (canEditAcl && (roles.length === 0 || (roles.includes(ADMIN) && scope.length === 0))) {
            setFields({
                ...(roles.length === 0 ? { roles: "Selecciona al menos un rol." } : {}),
                ...(roles.includes(ADMIN) && scope.length === 0
                    ? { scope: "Selecciona al menos un valor de scope." }
                    : {})
            });
            return;
        }

        const update = original ? UserFormUtils.updateRequest({ original, draft, sessionUser }) : undefined;
        if (!creating && !update) {
            setNotice("No hay cambios para guardar.");
            return;
        }

        setPending(true);
        try {
            const result = update
                ? await executeApiRequest((client) => client.updateUser(update))
                : await executeApiRequest(function createUserRequest(client) {
                      return client.createUser(UserFormUtils.createRequest({ draft, sessionUser }));
                  });
            if (!result.success) {
                setError(result.error.message);
                setFields(UserFormUtils.fieldErrors(result.error));
                return;
            }

            setDraft(undefined);
            setNotice(creating ? "Usuario creado." : "Usuario actualizado.");
            await onSaved();
        } finally {
            setPending(false);
        }
    }

    return (
        <>
            <form
                onSubmit={(event) => {
                    void saveUser(event);
                }}
            >
                <div className="users-panel user-details-fields">
                    {user && (
                        <div className="user-details-metadata user-details-fields">
                            <div className="user-detail-field">
                                <span id="user-id-label">ID</span>
                                <p id="user-id" className="user-detail-value" aria-labelledby="user-id-label">
                                    {user.id}
                                </p>
                            </div>
                            {details && (
                                <>
                                    <div className="user-detail-field">
                                        <span id="user-created-label">Fecha de alta (UTC)</span>
                                        <time
                                            className="user-detail-value"
                                            dateTime={details.created_at}
                                            aria-labelledby="user-created-label"
                                        >
                                            {DATE_FORMATTER.format(new Date(details.created_at)).replace(",", "")}
                                        </time>
                                    </div>
                                    <div className="user-detail-field">
                                        <span id="user-updated-label">Última modificación (UTC)</span>
                                        {details.updated_at ? (
                                            <time
                                                className="user-detail-value"
                                                dateTime={details.updated_at}
                                                aria-labelledby="user-updated-label"
                                            >
                                                {DATE_FORMATTER.format(new Date(details.updated_at)).replace(",", "")}
                                            </time>
                                        ) : (
                                            <p className="user-detail-value" aria-labelledby="user-updated-label">
                                                Sin modificaciones
                                            </p>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    )}
                    {user && <hr className="user-details-separator" />}
                    {(!user || details) && (
                        <div className="user-detail-field user-detail-field--status">
                            <label className="user-status-switch" data-active={active}>
                                <input
                                    type="checkbox"
                                    role="switch"
                                    aria-label="Estado"
                                    checked={active}
                                    disabled={!canEdit || ownAccount}
                                    onChange={({ currentTarget }) => updateDraft({ active: currentTarget.checked })}
                                />
                                <span className="user-status-track" aria-hidden="true" />
                                <span>{active ? "Activo" : "Inactivo"}</span>
                            </label>
                            <FieldMessage field="active" message={fields.active} />
                        </div>
                    )}
                    <div className="user-detail-field">
                        <label htmlFor="user-username">Nombre de usuario</label>
                        <input
                            id="user-username"
                            value={username}
                            required
                            minLength={3}
                            maxLength={30}
                            pattern="[a-z0-9_\-]+"
                            autoComplete="username"
                            autoCapitalize="none"
                            spellCheck={false}
                            readOnly={!canEdit}
                            aria-invalid={Boolean(fields.username)}
                            aria-describedby={fields.username ? "user-username-error" : undefined}
                            onBlur={() => {
                                if (editing) {
                                    updateDraft({ username: username.trim() });
                                }
                            }}
                            onChange={({ currentTarget }) => updateDraft({ username: currentTarget.value })}
                        />
                        <FieldMessage field="username" message={fields.username} />
                    </div>
                    {!ownAccount && editing && (
                        <div className="user-detail-field">
                            <label htmlFor="user-password">{creating ? "Contraseña" : "Nueva contraseña"}</label>
                            <input
                                id="user-password"
                                type="password"
                                autoComplete="new-password"
                                value={password}
                                required={creating}
                                minLength={12}
                                maxLength={128}
                                disabled={pending}
                                aria-invalid={Boolean(fields.password)}
                                aria-describedby={fields.password ? "user-password-error" : undefined}
                                onChange={({ currentTarget }) => updateDraft({ password: currentTarget.value })}
                            />
                            <FieldMessage field="password" message={fields.password} />
                        </div>
                    )}
                    {canEditAcl && (
                        <>
                            <fieldset
                                className="user-acl-field"
                                aria-describedby={fields.roles ? "user-roles-error" : undefined}
                            >
                                <legend>Roles</legend>
                                <div className="user-role-options">
                                    {ROLES.map(function renderRole(role) {
                                        return (
                                            <label key={role}>
                                                <input
                                                    type="checkbox"
                                                    checked={roles.includes(role)}
                                                    disabled={!canEdit || (ownAccount && role === ADMIN)}
                                                    onChange={({ currentTarget }) => {
                                                        updateDraft({
                                                            roles: UserFormUtils.selectRole({
                                                                values: roles,
                                                                role,
                                                                checked: currentTarget.checked
                                                            })
                                                        });
                                                    }}
                                                />
                                                {role}
                                            </label>
                                        );
                                    })}
                                </div>
                                <FieldMessage field="roles" message={fields.roles} />
                            </fieldset>
                            {roles.includes(ADMIN) && (
                                <fieldset
                                    className="user-acl-field"
                                    aria-describedby={fields.scope ? "user-scope-error" : undefined}
                                >
                                    <legend>Scope</legend>
                                    <div className="user-role-options">
                                        {ROLES.map(function renderScope(role) {
                                            return (
                                                <label key={role}>
                                                    <input
                                                        type="checkbox"
                                                        checked={scope.includes(role)}
                                                        disabled={
                                                            !canEdit ||
                                                            (role === ADMIN && Boolean(user?.scope?.includes(ADMIN)))
                                                        }
                                                        onChange={({ currentTarget }) => {
                                                            updateDraft({
                                                                scope: UserFormUtils.selectRole({
                                                                    values: scope,
                                                                    role,
                                                                    checked: currentTarget.checked
                                                                })
                                                            });
                                                        }}
                                                    />
                                                    {role}
                                                </label>
                                            );
                                        })}
                                    </div>
                                    <FieldMessage field="scope" message={fields.scope} />
                                </fieldset>
                            )}
                        </>
                    )}
                </div>
                {error && <p role="alert">{error}</p>}
                {notice && <p role="status">{notice}</p>}
                <div className="user-details-actions">
                    {editing ? (
                        <>
                            <button
                                className="user-action"
                                type="button"
                                disabled={pending}
                                onClick={() => {
                                    setDraft(undefined);
                                    setFields({});
                                    setError(null);
                                    setNotice(null);
                                    onCancel?.();
                                }}
                            >
                                Cancelar
                            </button>
                            <button className="user-action user-action--primary" type="submit" disabled={pending}>
                                {pending ? "Guardando…" : creating ? "Crear usuario" : "Guardar"}
                            </button>
                        </>
                    ) : (
                        <button className="user-action" type="button" disabled={pending} onClick={startEditing}>
                            <span className="user-icon user-icon--edit" aria-hidden="true" />
                            Editar
                        </button>
                    )}
                    {onDelete && (
                        <button
                            className="user-action user-action--danger"
                            type="button"
                            aria-label="Eliminar usuario"
                            disabled={pending}
                            onClick={onDelete}
                        >
                            <span className="user-icon user-icon--trash" aria-hidden="true" />
                            Eliminar
                        </button>
                    )}
                </div>
            </form>
            {ownAccount && <OwnPasswordForm enabled={!pending} />}
        </>
    );
}
