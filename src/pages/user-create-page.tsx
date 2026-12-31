import { Link, useNavigate, useOutletContext } from "react-router";
import UserForm from "../components/user-form";
import NAVIGATION_ROUTES from "../config/navigation/navigation-routes";
import type UserDetailsContext from "../types/user/user-details";

const USERS_PATH = NAVIGATION_ROUTES.USERS.path;

export default function UserCreatePage() {
    const { refreshUsers } = useOutletContext<UserDetailsContext>();
    const navigate = useNavigate();

    async function userCreated(): Promise<void> {
        refreshUsers();
        await navigate(USERS_PATH, { replace: true });
    }

    return (
        <main className="users-page" aria-label="Crear usuario">
            <div className="user-details-layout">
                <Link className="user-details-back" to={USERS_PATH} aria-label="Volver a usuarios">
                    <span aria-hidden="true">←</span>
                </Link>
                <h1>Crear usuario</h1>
                <UserForm
                    onSaved={userCreated}
                    onCancel={() => {
                        void navigate(USERS_PATH);
                    }}
                />
            </div>
        </main>
    );
}
