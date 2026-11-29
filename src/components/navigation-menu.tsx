import { useId, useRef } from "react";
import { Link, NavLink, useMatch } from "react-router";
import NAVIGATION_ROUTES from "../config/navigation/navigation-routes";
import "../styles/components/navigation-menu.css";

const { LOGS, USERS, PROFILE } = NAVIGATION_ROUTES;
const PRIMARY_ROUTES = [LOGS, USERS] as const;
const BRAND_ICON_URL = `${import.meta.env.BASE_URL}assets/dark-favicon.png`;

export default function NavigationMenu() {
    const accountMenuId = useId();
    const accountMenu = useRef<HTMLDivElement>(null);
    const isProfileActive = useMatch(PROFILE.path) !== null;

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
                    <span className={`nav-icon nav-icon--${PROFILE.icon}`} aria-hidden="true" />
                    Admin
                    <span className="app-account-chevron" aria-hidden="true" />
                </button>
                <div className="app-account-menu" id={accountMenuId} popover="auto" ref={accountMenu}>
                    <NavLink to={PROFILE.path} onClick={() => accountMenu.current?.hidePopover()}>
                        {PROFILE.label}
                    </NavLink>
                    <button type="button" disabled>
                        Cerrar sesión
                    </button>
                </div>
            </div>
        </header>
    );
}
