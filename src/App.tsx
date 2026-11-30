import { Navigate, Outlet, Route, Routes } from "react-router";
import NavigationMenu from "./components/navigation-menu";
import { useTheme } from "./components/theme-provider";
import NAVIGATION_ROUTES from "./config/navigation/navigation-routes";
import LogsPage from "./pages/logs-page";
import UserDetailsPage from "./pages/user-details-page";
import UsersPage from "./pages/users-page";

const {
    LOGS: { path: LOGS_PATH },
    USERS,
    PROFILE
} = NAVIGATION_ROUTES;

function NavigationLayout() {
    const { mode } = useTheme();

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
            <Route element={<NavigationLayout />}>
                <Route index element={<Navigate to={LOGS_PATH} replace />} />
                <Route path={LOGS_PATH} element={<LogsPage />} />
                <Route path={USERS.path} element={<UsersPage />}>
                    <Route path=":userId" element={<UserDetailsPage />} />
                </Route>
                <Route path={PROFILE.path} element={null} />
                <Route path="*" element={<Navigate to={LOGS_PATH} replace />} />
            </Route>
        </Routes>
    );
}
