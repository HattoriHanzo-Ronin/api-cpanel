import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useAppContext } from "../components/app-context-provider";
import { useOperationContext } from "../components/operation-provider";
import UserForm from "../components/user-form";
import ConfirmationDialog from "../components/confirmation-dialog";
import NAVIGATION_ROUTES from "../config/navigation/navigation-routes";
import type { User } from "../types/user/user";
import UserFormUtils from "../utils/user/user-form-utils";
import "../styles/pages/users-page.css";

const USERS_PATH = NAVIGATION_ROUTES.USERS.path;

export default function ProfilePage() {
    const { user: sessionUser } = useAppContext();
    const { executeApiRequest, authManager, userSubscription } = useOperationContext();
    const [details, setDetails] = useState<User>();
    const [revision, setRevision] = useState<number>(0);
    const [error, setError] = useState<string | null>(null);
    const [sessionError, setSessionError] = useState<string | null>(null);
    const [subscriptionError, setSubscriptionError] = useState<string | null>(null);
    const [showConfirmation, setShowConfirmation] = useState<boolean>(false);
    const [deleting, setDeleting] = useState<boolean>(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const pendingRequest = useRef<Promise<void>>(Promise.resolve());
    const id = sessionUser?.id;
    const administrator = UserFormUtils.isAdministrator(sessionUser);
    const superAdministrator = UserFormUtils.isSuperAdministrator(sessionUser);

    useEffect(() => {
        let current = true;
        async function loadDetails(): Promise<void> {
            if (!current || !id || !superAdministrator) {
                return;
            }

            const result = await executeApiRequest((client) => client.getUser({ id }));
            if (!current) {
                return;
            }

            if (result.success) {
                setDetails(result.data);
                setError(null);
            } else {
                setError(result.error.message);
            }
        }

        pendingRequest.current = pendingRequest.current.then(loadDetails);
        return () => {
            current = false;
        };
    }, [executeApiRequest, id, revision, superAdministrator]);

    useEffect(() => {
        if (!superAdministrator) {
            return undefined;
        }

        userSubscription.start({
            entity: "users",
            onChange: () => setRevision((value) => value + 1),
            onError: setSubscriptionError
        });
        return () => {
            void userSubscription.stop();
        };
    }, [userSubscription, superAdministrator]);

    async function profileSaved(): Promise<void> {
        setSessionError(null);
        await userSubscription.pause();
        const restored = await authManager.restoreSessionResult();
        if (!restored.success) {
            setSessionError(
                `Los cambios se guardaron, pero no se pudo actualizar la sesión. ${restored.error?.message ?? ""}`
            );
        }

        userSubscription.restart();
        setRevision((value) => value + 1);
    }

    async function deleteAccount(): Promise<void> {
        if (!id || deleting) {
            return;
        }

        setDeleting(true);
        setDeleteError(null);
        try {
            const result = await executeApiRequest((client) => client.deleteUser({ id }));
            if (!result.success) {
                setDeleteError(result.error.message);
                return;
            }

            await userSubscription.pause();
            await authManager.logout();
            authManager.clearSession();
        } finally {
            setDeleting(false);
        }
    }

    const account = superAdministrator ? (details?.id === id ? details : undefined) : sessionUser;
    return (
        <main className="users-page" aria-label="Mi perfil">
            <div className="user-details-layout">
                {administrator && (
                    <Link className="user-details-back" to={USERS_PATH} aria-label="Volver a usuarios">
                        <span aria-hidden="true">←</span>
                    </Link>
                )}
                <h1>
                    Mi perfil <span className="user-own-account">Tu cuenta</span>
                </h1>
                {!account && !error && <p role="status">Cargando perfil…</p>}
                {error && (
                    <p role="alert">
                        {error}{" "}
                        <button className="user-action" type="button" onClick={() => setRevision((value) => value + 1)}>
                            Reintentar
                        </button>
                    </p>
                )}
                {sessionError && <p role="alert">{sessionError}</p>}
                {subscriptionError && <p role="status">{subscriptionError}</p>}
                {account && (
                    <UserForm
                        key={account.id}
                        user={account}
                        onSaved={profileSaved}
                        onDelete={
                            superAdministrator
                                ? () => {
                                      setShowConfirmation(true);
                                      setDeleteError(null);
                                  }
                                : undefined
                        }
                    />
                )}
                {showConfirmation && sessionUser && (
                    <ConfirmationDialog
                        title="Eliminar tu cuenta"
                        pending={deleting}
                        error={deleteError}
                        message={`Se eliminará tu cuenta ${sessionUser.username} y se cerrará tu sesión. Esta acción no se puede deshacer.`}
                        onConfirm={() => {
                            void deleteAccount();
                        }}
                        onCancel={() => setShowConfirmation(false)}
                    />
                )}
            </div>
        </main>
    );
}
