import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import AUTH_API_PATH from "./src/config/auth/auth-api-path.ts";
import LOG_API_PATH from "./src/config/log/log-api-path.ts";
import SOCKET_API_PATH from "./src/config/socket/socket-api-path.ts";

const { SESSIONS, EVENTS } = SOCKET_API_PATH;

export default defineConfig(({ mode }) => {
    const { API_PROXY_TARGET } = loadEnv(mode, process.cwd(), "API_");
    const proxy = API_PROXY_TARGET
        ? {
              [AUTH_API_PATH]: { target: API_PROXY_TARGET, changeOrigin: true },
              [LOG_API_PATH]: { target: API_PROXY_TARGET, changeOrigin: true },
              [SESSIONS]: { target: API_PROXY_TARGET, changeOrigin: true },
              [EVENTS]: { target: API_PROXY_TARGET, changeOrigin: true, ws: true }
          }
        : undefined;
    return {
        server: {
            proxy,
            fs: {
                deny: [
                    ".env",
                    ".env.*",
                    "*.{crt,pem,key,p12,pfx,cer,der}",
                    ".npmrc",
                    ".yarnrc.yml",
                    "**/.git/**",
                    "**/docs/**",
                    "**/*.log"
                ]
            }
        },
        preview: { proxy },
        plugins: [react()]
    };
});
