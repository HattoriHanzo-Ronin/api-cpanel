import { useState, type SubmitEvent } from "react";
import { Navigate, useLocation } from "react-router";
import { useAppContext } from "../components/app-context-provider";
import { useTheme } from "../components/theme-provider";
import { useOperationContext } from "../components/operation-provider";
import PasswordInput from "../components/password-input";
import NAVIGATION_ROUTES from "../config/navigation/navigation-routes";
import "../styles/pages/login-page.css";

export default function LoginPage() {
    const { isAuthenticated, isRestoring, error: sessionError, setError: setSessionError } = useAppContext();
    const { authManager } = useOperationContext();
    const { mode } = useTheme();
    const { search } = useLocation();
    const [username, setUsername] = useState<string>("");
    const [password, setPassword] = useState<string>("");
    const [pending, setPending] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const destination = new URLSearchParams(search).get("returnTo") ?? "/";
    const safeDestination =
        destination.startsWith("/") &&
        !destination.startsWith("//") &&
        !destination.startsWith(NAVIGATION_ROUTES.LOGIN.path) &&
        !destination.includes("\\")
            ? destination
            : "/";

    async function login(event: SubmitEvent<HTMLFormElement>): Promise<void> {
        event.preventDefault();
        if (pending) {
            return;
        }

        setPending(true);
        setError(null);
        setSessionError(null);
        try {
            const result = await authManager.login({ username, password });
            if (result.success) {
                setPassword("");
            } else {
                setError(result.error.message);
            }
        } finally {
            setPending(false);
        }
    }

    if (isAuthenticated) {
        return <Navigate to={safeDestination} replace />;
    }

    return (
        <main className="login-page" data-theme={mode}>
            <form className="login-form" onSubmit={login}>
                <h1>Iniciar sesión</h1>
                <label htmlFor="login-username">Usuario</label>
                <input
                    id="login-username"
                    autoComplete="username"
                    required
                    value={username}
                    onChange={({ currentTarget }) => setUsername(currentTarget.value)}
                />
                <label htmlFor="login-password">Contraseña</label>
                <PasswordInput
                    id="login-password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={({ currentTarget }) => setPassword(currentTarget.value)}
                />
                {(error ?? sessionError) && <p role="alert">{error ?? sessionError}</p>}
                <button type="submit" disabled={pending || isRestoring}>
                    {pending ? "Iniciando sesión…" : "Entrar"}
                </button>
            </form>
        </main>
    );
}
