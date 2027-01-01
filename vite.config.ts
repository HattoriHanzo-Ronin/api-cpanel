import type { IncomingMessage } from "node:http";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import OPERATION_API_PATH from "./src/config/operation/operation-api-path.ts";
import USER_API_PATH from "./src/config/user/user-api-path.ts";
import AUTH_API_PATH from "./src/config/auth/auth-api-path.ts";
import LOG_API_PATH from "./src/config/log/log-api-path.ts";
import SOCKET_API_PATH from "./src/config/socket/socket-api-path.ts";

const { SESSIONS, EVENTS } = SOCKET_API_PATH;

function bypassHtmlNavigation(request: IncomingMessage): string | undefined {
    const { method, headers, url } = request;
    if (method === "GET" && headers.accept?.toLowerCase().includes("text/html")) {
        return url;
    }

    return undefined;
}

export default defineConfig(({ mode }) => {
    const { API_PROXY_TARGET } = loadEnv(mode, process.cwd(), "API_");
    const proxy = API_PROXY_TARGET
        ? {
              [AUTH_API_PATH]: { target: API_PROXY_TARGET, changeOrigin: true },
              [LOG_API_PATH]: { target: API_PROXY_TARGET, changeOrigin: true },
              [USER_API_PATH]: {
                  target: API_PROXY_TARGET,
                  changeOrigin: true,
                  bypass: bypassHtmlNavigation
              },
              [OPERATION_API_PATH]: { target: API_PROXY_TARGET, changeOrigin: true, bypass: bypassHtmlNavigation },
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
