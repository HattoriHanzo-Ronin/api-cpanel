import NAVIGATION_ROUTES from "../config/navigation/navigation-routes";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useOutlet } from "react-router";
import { useAppContext } from "../components/app-context-provider";
import { useOperationContext } from "../components/operation-provider";
import ConfirmationDialog from "../components/confirmation-dialog";
import type { User, UserDeletionFailure, UserDeletionResult, UserIdsParams } from "../types/user/user";
import type UserDetailsContext from "../types/user/user-details";
import UserFormUtils from "../utils/user/user-form-utils";
import "../styles/pages/users-page.css";

const PROFILE_PATH = NAVIGATION_ROUTES.PROFILE.path;

function normalizeSearch(value: string): string {
    return value
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .toLowerCase()
        .trim();
}

export default function UsersPage() {
    const { user: sessionUser } = useAppContext();
    const { executeApiRequest, authManager, userSubscription } = useOperationContext();
    const [users, setUsers] = useState<readonly User[]>();
    const [search, setSearch] = useState<string>("");
    const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
    const [revision, setRevision] = useState<number>(0);
    const [error, setError] = useState<string | null>(null);
    const [subscriptionError, setSubscriptionError] = useState<string | null>(null);
    const [confirmationIds, setConfirmationIds] = useState<readonly string[]>();
    const [deleting, setDeleting] = useState<boolean>(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const pendingRequest = useRef<Promise<void>>(Promise.resolve());
    const administrator = UserFormUtils.isAdministrator(sessionUser);
    const refreshUsers = useCallback(() => setRevision((value) => value + 1), []);

    useEffect(() => {
        let current = true;
        async function loadUsers(): Promise<void> {
            if (!current || !administrator) {
                return;
            }

            const result = await executeApiRequest((client) => client.listUsers());
            if (!current) {
                return;
            }

            if (!result.success) {
                setError(result.error.message);
                return;
            }

            setUsers(result.data.users);
            setSelectedIds((ids) => ids.filter((id) => result.data.users.some(({ id: userId }) => userId === id)));
            setError(null);
        }

        pendingRequest.current = pendingRequest.current.then(loadUsers);
        return () => {
            current = false;
        };
    }, [executeApiRequest, revision, administrator]);

    useEffect(() => {
        if (!administrator) {
            return undefined;
        }

        userSubscription.start({ entity: "users", onChange: refreshUsers, onError: setSubscriptionError });
        return () => {
            void userSubscription.stop();
        };
    }, [userSubscription, administrator, refreshUsers]);

    async function removeUsers(params: UserIdsParams): Promise<UserDeletionResult> {
        const { ids } = params;
        const deletedIds: string[] = [];
        const failures: UserDeletionFailure[] = [];
        const ownId = sessionUser?.id;
        const orderedIds = [...new Set(ids)].sort(
            (first, second) => Number(first === ownId) - Number(second === ownId)
        );
        for (const id of orderedIds) {
            const result = await executeApiRequest((client) => client.deleteUser({ id }));
            if (!result.success) {
                failures.push({ id, error: result.error });
                continue;
            }

            deletedIds.push(result.data.id);
            if (id === ownId) {
                await userSubscription.pause();
                await authManager.logout();
                authManager.clearSession();
                return { deletedIds, failures };
            }
        }

        setUsers((current) => current?.filter(({ id }) => !deletedIds.includes(id)));
        setSelectedIds((current) => current.filter((id) => !deletedIds.includes(id)));
        refreshUsers();
        return { deletedIds, failures };
    }

    async function confirmDeletion(): Promise<void> {
        if (!confirmationIds || deleting) {
            return;
        }

        setDeleting(true);
        setDeleteError(null);
        try {
            const { failures } = await removeUsers({ ids: confirmationIds });
            if (failures.length > 0) {
                setConfirmationIds(failures.map(({ id }) => id));
                setDeleteError(failures.map(({ id, error: failure }) => `${id}: ${failure.message}`).join("\n"));
            } else {
                setConfirmationIds(undefined);
            }
        } finally {
            setDeleting(false);
        }
    }

    const details = useOutlet({ revision, refreshUsers, removeUsers } satisfies UserDetailsContext);
    if (!administrator) {
        return (
            <main className="users-page" aria-label="Usuarios">
                <p role="alert">No tienes permisos para administrar usuarios.</p>
            </main>
        );
    }

    if (details) {
        return details;
    }

    const query = normalizeSearch(search);
    const visibleUsers = query
        ? users?.filter(
              ({ username, id }) => normalizeSearch(username).includes(query) || id.toLowerCase().includes(query)
          )
        : users;

    function changeSelection(userId: string, checked: boolean): void {
        setSelectedIds((current) => (checked ? [...current, userId] : current.filter((id) => id !== userId)));
    }

    return (
        <main className="users-page" aria-label="Usuarios">
            <div className="users-toolbar">
                <div className="users-toolbar-actions">
                    <Link className="user-action user-action--primary" to="new">
                        Crear usuario
                    </Link>
                    <button
                        className="user-action user-action--danger"
                        type="button"
                        disabled={selectedIds.length === 0}
                        onClick={() => {
                            setConfirmationIds(selectedIds);
                            setDeleteError(null);
                        }}
                    >
                        <span className="user-icon user-icon--trash" aria-hidden="true" />
                        Eliminar seleccionados
                    </button>
                </div>
                <div className="users-search">
                    <span className="user-icon user-icon--search" aria-hidden="true" />
                    <input
                        type="search"
                        aria-label="Buscar usuario"
                        placeholder="Buscar usuario..."
                        value={search}
                        onChange={({ currentTarget }) => setSearch(currentTarget.value)}
                    />
                </div>
            </div>
            {users === undefined && !error && <p role="status">Cargando usuarios…</p>}
            {error && (
                <p role="alert">
                    {error}{" "}
                    <button className="user-action" type="button" onClick={refreshUsers}>
                        Reintentar
                    </button>
                </p>
            )}
            {subscriptionError && <p role="status">{subscriptionError}</p>}
            {visibleUsers?.length === 0 && <p role="status">No hay usuarios</p>}
            {visibleUsers && visibleUsers.length > 0 && (
                <ul className="users-list">
                    {visibleUsers.map(function renderUser({ id, username }) {
                        return (
                            <li key={id}>
                                <input
                                    type="checkbox"
                                    aria-label={`Seleccionar a ${username}`}
                                    checked={selectedIds.includes(id)}
                                    onChange={({ currentTarget }) => changeSelection(id, currentTarget.checked)}
                                />
                                <Link
                                    className="user-list-card"
                                    to={id === sessionUser?.id ? PROFILE_PATH : id}
                                    aria-label={id === sessionUser?.id ? `${username}, tu cuenta` : username}
                                >
                                    <dl>
                                        <div>
                                            <dt>ID</dt>
                                            <dd>{id}</dd>
                                        </div>
                                        <div>
                                            <dt>Nombre de usuario</dt>
                                            <dd>
                                                {username}
                                                {id === sessionUser?.id && (
                                                    <span className="user-own-account">Tu cuenta</span>
                                                )}
                                            </dd>
                                        </div>
                                    </dl>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            )}
            {confirmationIds && (
                <ConfirmationDialog
                    title="Eliminar usuarios"
                    message={`Se eliminarán ${confirmationIds.length} usuarios. Esta acción no se puede deshacer.${confirmationIds.includes(String(sessionUser?.id)) ? " Incluye tu propia cuenta y cerrará tu sesión." : ""}`}
                    pending={deleting}
                    error={deleteError}
                    onConfirm={() => {
                        void confirmDeletion();
                    }}
                    onCancel={() => setConfirmationIds(undefined)}
                />
            )}
        </main>
    );
}
