import { useState, type SubmitEvent } from "react";
import { Link, useNavigate, useOutletContext, useParams } from "react-router";
import NAVIGATION_ROUTES from "../config/navigation/navigation-routes";
import USER_ROLES from "../config/user/user-roles";
import type { UserDetailsContext, UserDetailsFormProps, UserDraft } from "../types/user/user-details";

const USERS_PATH = NAVIGATION_ROUTES.USERS.path;
const { ADMINISTRATOR, MEMBER } = USER_ROLES;

const JOINED_DATE_FORMATTER = new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "UTC"
});

function UserDetailsForm(props: UserDetailsFormProps) {
    const { user, updateUser, removeUsers } = props;
    const [draft, setDraft] = useState<UserDraft | null>(null);
    const navigate = useNavigate();
    const { id, createdAt } = user;
    const { name, email, role, active } = draft ?? user;
    const editing = draft !== null;

    function updateDraft(changes: Partial<UserDraft>): void {
        setDraft((currentDraft) => (currentDraft === null ? null : { ...currentDraft, ...changes }));
    }

    function saveUser(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (draft === null || !draft.name.trim()) {
            return;
        }

        updateUser({ ...user, ...draft, name: draft.name.trim(), email: draft.email.trim() });
        setDraft(null);
    }

    function deleteUser(): void {
        removeUsers([id]);
        void navigate(USERS_PATH, { replace: true });
    }

    return (
        <form onSubmit={saveUser}>
            <div className="users-panel user-details-fields">
                <div className="user-detail-field user-detail-field--status">
                    <label className="user-status-switch" data-active={active}>
                        <input
                            type="checkbox"
                            role="switch"
                            aria-label="Estado"
                            checked={active}
                            disabled={!editing}
                            onChange={({ currentTarget }) => updateDraft({ active: currentTarget.checked })}
                        />
                        <span className="user-status-track" aria-hidden="true" />
                        <span>{active ? "Activo" : "Inactivo"}</span>
                    </label>
                </div>
                <div className="user-detail-field">
                    <label htmlFor="user-id">ID</label>
                    <input id="user-id" value={id} readOnly />
                </div>
                <div className="user-detail-field">
                    <label htmlFor="user-name">Nombre</label>
                    <input
                        id="user-name"
                        value={name}
                        readOnly={!editing}
                        required
                        pattern=".*\S.*"
                        onChange={({ currentTarget }) => updateDraft({ name: currentTarget.value })}
                    />
                </div>
                <div className="user-detail-field">
                    <label htmlFor="user-email">Correo</label>
                    <input
                        id="user-email"
                        type="email"
                        value={email}
                        readOnly={!editing}
                        required
                        onChange={({ currentTarget }) => updateDraft({ email: currentTarget.value })}
                    />
                </div>
                <div className="user-detail-field">
                    <label htmlFor="user-role">Rol</label>
                    <select
                        id="user-role"
                        value={role}
                        disabled={!editing}
                        onChange={({ currentTarget }) => {
                            const nextRole = currentTarget.value === ADMINISTRATOR ? ADMINISTRATOR : MEMBER;
                            updateDraft({ role: nextRole });
                        }}
                    >
                        <option value={ADMINISTRATOR}>Administrador</option>
                        <option value={MEMBER}>Usuario</option>
                    </select>
                </div>
                <div className="user-detail-field">
                    <span>Fecha de alta</span>
                    <time dateTime={createdAt}>
                        {JOINED_DATE_FORMATTER.format(new Date(createdAt)).replace(",", "")}
                    </time>
                </div>
            </div>
            <div className="user-details-actions">
                {editing ? (
                    <>
                        <button className="user-action" type="button" onClick={() => setDraft(null)}>
                            Cancelar
                        </button>
                        <button className="user-action user-action--primary" type="submit">
                            Guardar
                        </button>
                    </>
                ) : (
                    <button
                        className="user-action"
                        type="button"
                        onClick={() => setDraft({ name, email, role, active })}
                    >
                        <span className="user-icon user-icon--edit" aria-hidden="true" />
                        Editar
                    </button>
                )}
                <button className="user-action user-action--danger" type="button" onClick={deleteUser}>
                    <span className="user-icon user-icon--trash" aria-hidden="true" />
                    Eliminar
                </button>
            </div>
        </form>
    );
}

export default function UserDetailsPage() {
    const { userId } = useParams();
    const { users, updateUser, removeUsers } = useOutletContext<UserDetailsContext>();
    const user = users?.find(({ id }) => id === userId);

    return (
        <main className="users-page" aria-label="Ficha de usuario">
            <div className="user-details-layout">
                <Link className="user-details-back" to={USERS_PATH} aria-label="Volver a usuarios">
                    <span aria-hidden="true">←</span>
                </Link>
                {users === undefined && <p role="status">Cargando usuario…</p>}
                {users !== undefined && !user && <p role="status">No se encontró el usuario.</p>}
                {user && (
                    <UserDetailsForm key={user.id} user={user} updateUser={updateUser} removeUsers={removeUsers} />
                )}
            </div>
        </main>
    );
}
