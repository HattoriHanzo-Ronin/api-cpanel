const LOG_LEVELS = Object.freeze({ DEBUG: "debug", INFO: "info", WARN: "warn", ERROR: "error" } as const);
const LOG_SERVICES = Object.freeze({
    MAIN_API: "main-api",
    API_SPRING: "api-spring",
    THUMBNAIL_GENERATOR: "thumbnail-generator",
    ROUTER_CPANEL_SERVICE: "router-cpanel-service"
} as const);

export { LOG_LEVELS, LOG_SERVICES };
