const NAVIGATION_ROUTES = Object.freeze({
    LOGIN: { path: "/login" },
    LOGS: { path: "/logs", label: "Logs", icon: "logs" },
    USERS: { path: "/users", label: "Usuarios", icon: "users" },
    PROFILE: { path: "/profile", label: "Perfil", icon: "profile" }
} as const);

export default NAVIGATION_ROUTES;
