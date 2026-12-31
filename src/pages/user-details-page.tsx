import { useEffect, useRef, useState } from "react";
import { Navigate, Link, useNavigate, useOutletContext, useParams } from "react-router";
import { useAppContext } from "../components/app-context-provider";
import { useOperationContext } from "../components/operation-provider";
import ConfirmationDialog from "../components/confirmation-dialog";
import UserForm from "../components/user-form";
import NAVIGATION_ROUTES from "../config/navigation/navigation-routes";
import type { User } from "../types/user/user";
import type UserDetailsContext from "../types/user/user-details";

const {
    USERS: { path: USERS_PATH },
    PROFILE: { path: PROFILE_PATH }
} = NAVIGATION_ROUTES;

export default function UserDetailsPage() {
    const { userId } = useParams();
    const { user: sessionUser } = useAppContext();
    const { executeApiRequest } = useOperationContext();
    const { revision, refreshUsers, removeUsers } = useOutletContext<UserDetailsContext>();
    const [user, setUser] = useState<User>();
    const [error, setError] = useState<string | null>(null);
    const [showConfirmation, setShowConfirmation] = useState<boolean>(false);
    const [deleting, setDeleting] = useState<boolean>(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const pendingRequest = useRef<Promise<void>>(Promise.resolve());
    const navigate = useNavigate();
    const ownAccount = sessionUser?.id === userId;

    useEffect(() => {
        let current = true;
        async function loadUser(): Promise<void> {
            if (!current || !userId || ownAccount) {
                return;
            }

            const result = await executeApiRequest((client) => client.getUser({ id: userId }));
            if (!current) {
                return;
            }

            if (result.success) {
                setUser(result.data);
                setError(null);
            } else {
                setUser(undefined);
                setError(result.error.message);
            }
        }

        pendingRequest.current = pendingRequest.current.then(loadUser);
        return () => {
            current = false;
        };
    }, [executeApiRequest, userId, revision, ownAccount]);

    async function userSaved(): Promise<void> {
        refreshUsers();
    }

    async function deleteUser(): Promise<void> {
        if (!userId || deleting) {
            return;
        }

        setDeleting(true);
        setDeleteError(null);
        try {
            const { failures } = await removeUsers({ ids: [userId] });
            if (failures.length > 0) {
                setDeleteError(failures[0].error.message);
                return;
            }

            void navigate(USERS_PATH, { replace: true });
        } finally {
            setDeleting(false);
        }
    }

    if (ownAccount) {
        return <Navigate to={PROFILE_PATH} replace />;
    }

    const selectedUser = user?.id === userId ? user : undefined;
    return (
        <main className="users-page" aria-label="Ficha de usuario">
            <div className="user-details-layout">
                <Link className="user-details-back" to={USERS_PATH} aria-label="Volver a usuarios">
                    <span aria-hidden="true">←</span>
                </Link>
                {!selectedUser && !error && <p role="status">Cargando usuario…</p>}
                {error && (
                    <p role="alert">
                        {error}{" "}
                        <button className="user-action" type="button" onClick={refreshUsers}>
                            Reintentar
                        </button>
                    </p>
                )}
                {selectedUser && (
                    <>
                        <UserForm
                            key={selectedUser.id}
                            user={selectedUser}
                            onSaved={userSaved}
                            onDelete={() => {
                                setShowConfirmation(true);
                                setDeleteError(null);
                            }}
                        />
                        {showConfirmation && (
                            <ConfirmationDialog
                                title="Eliminar usuario"
                                pending={deleting}
                                error={deleteError}
                                message={`Se eliminará a ${selectedUser.username}. Esta acción no se puede deshacer.`}
                                onConfirm={() => {
                                    void deleteUser();
                                }}
                                onCancel={() => setShowConfirmation(false)}
                            />
                        )}
                    </>
                )}
            </div>
        </main>
    );
}
