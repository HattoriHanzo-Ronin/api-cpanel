import { useId, useRef, useState } from "react";
import { Link, NavLink, useMatch } from "react-router";
import { useAppContext } from "./app-context-provider";
import { useOperationContext } from "./operation-provider";
import NAVIGATION_ROUTES from "../config/navigation/navigation-routes";
import "../styles/components/navigation-menu.css";

const {
    LOGS,
    USERS,
    PROFILE: { path: PROFILE_PATH, label: PROFILE_LABEL, icon: PROFILE_ICON }
} = NAVIGATION_ROUTES;
const PRIMARY_ROUTES = [LOGS, USERS] as const;
const BRAND_ICON_URL = `${import.meta.env.BASE_URL}assets/dark-favicon.png`;

export default function NavigationMenu() {
    const { user } = useAppContext();
    const { username } = user ?? {};
    const { authManager, logSubscription, userSubscription } = useOperationContext();
    const [loggingOut, setLoggingOut] = useState<boolean>(false);
    const [logoutError, setLogoutError] = useState<string | null>(null);
    const accountMenuId = useId();
    const accountMenu = useRef<HTMLDivElement>(null);
    const isProfileActive = useMatch(PROFILE_PATH) !== null;

    async function logout(): Promise<void> {
        if (loggingOut) {
            return;
        }

        setLoggingOut(true);
        setLogoutError(null);
        try {
            await Promise.all([logSubscription.pause(), userSubscription.pause()]);
            const result = await authManager.logout();
            if (!result.success) {
                setLogoutError(result.error.message);
                logSubscription.restart();
                userSubscription.restart();
            }
        } finally {
            setLoggingOut(false);
        }
    }

    return (
        <header className="app-header">
            <Link className="app-brand" to="/" aria-label="Inicio">
                <img src={BRAND_ICON_URL} width="44" height="44" alt="" />
            </Link>

            <nav className="app-navigation" aria-label="Navegación principal">
                {PRIMARY_ROUTES.map(function renderNavigationLink({ path, label, icon }) {
                    return (
                        <NavLink className="app-nav-link" key={path} to={path}>
                            <span className={`nav-icon nav-icon--${icon}`} aria-hidden="true" />
                            {label}
                        </NavLink>
                    );
                })}
            </nav>

            <div className="app-account">
                <button
                    className="app-account-button"
                    type="button"
                    popoverTarget={accountMenuId}
                    data-active={isProfileActive}
                >
                    <span className={`nav-icon nav-icon--${PROFILE_ICON}`} aria-hidden="true" />
                    {typeof username === "string" ? username : "Cuenta"}
                    <span className="app-account-chevron" aria-hidden="true" />
                </button>
                <div className="app-account-menu" id={accountMenuId} popover="auto" ref={accountMenu}>
                    <NavLink to={PROFILE_PATH} onClick={() => accountMenu.current?.hidePopover()}>
                        {PROFILE_LABEL}
                    </NavLink>
                    <button
                        type="button"
                        disabled={loggingOut}
                        onClick={() => {
                            void logout();
                        }}
                    >
                        {loggingOut ? "Cerrando sesión…" : "Cerrar sesión"}
                    </button>
                    {logoutError && <p role="alert">{logoutError}</p>}
                </div>
            </div>
        </header>
    );
}
