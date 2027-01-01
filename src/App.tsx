import { Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import { useAppContext } from "./components/app-context-provider";
import LoginPage from "./pages/login-page";
import NavigationMenu from "./components/navigation-menu";
import { useTheme } from "./components/theme-provider";
import NAVIGATION_ROUTES from "./config/navigation/navigation-routes";
import LogsPage from "./pages/logs-page";
import { OPERATION_VIEWS } from "./config/operation/operation-record";
import OperationsPage from "./pages/operations-page";
import ProfilePage from "./pages/profile-page";
import UserCreatePage from "./pages/user-create-page";
import UserDetailsPage from "./pages/user-details-page";
import UsersPage from "./pages/users-page";

const OPERATION_ROUTES = Object.values(OPERATION_VIEWS);

const {
    LOGIN: { path: LOGIN_PATH },
    LOGS: { path: LOGS_PATH },
    USERS,
    OPERATIONS,
    PROFILE
} = NAVIGATION_ROUTES;

function NavigationLayout() {
    const { mode } = useTheme();
    const { isAuthenticated, isRestoring } = useAppContext();
    const { pathname, search } = useLocation();

    if (isRestoring) {
        return <p role="status">Restaurando sesión…</p>;
    }

    if (!isAuthenticated) {
        return <Navigate to={`${LOGIN_PATH}?returnTo=${encodeURIComponent(pathname + search)}`} replace />;
    }

    return (
        <div className="app-shell" data-theme={mode}>
            <NavigationMenu />
            <div className="app-content">
                <Outlet />
            </div>
        </div>
    );
}

export default function App() {
    return (
        <Routes>
            <Route path={LOGIN_PATH} element={<LoginPage />} />
            <Route element={<NavigationLayout />}>
                <Route index element={<Navigate to={LOGS_PATH} replace />} />
                <Route path={LOGS_PATH} element={<LogsPage />} />
                <Route path={OPERATIONS.path} element={<OperationsPage />} />
                {OPERATION_ROUTES.map(function operationRoute({ value, path }) {
                    return <Route key={value} path={path} element={<OperationsPage key={value} view={value} />} />;
                })}
                <Route path={USERS.path} element={<UsersPage />}>
                    <Route path="new" element={<UserCreatePage />} />
                    <Route path=":userId" element={<UserDetailsPage />} />
                </Route>
                <Route path={PROFILE.path} element={<ProfilePage />} />
                <Route path="*" element={<Navigate to={LOGS_PATH} replace />} />
            </Route>
        </Routes>
    );
}
