import console from "node:console";
import type { ServerResponse } from "node:http";
import { URLSearchParams } from "node:url";
import type { Connect, Plugin, PreviewServer, ViteDevServer } from "vite";
import LOG_API_PATH from "./src/config/log/log-api-path.ts";
import { LOG_SERVICES } from "./src/config/log/log-record.ts";
import type { LogPage } from "./src/types/log/log-record.ts";
import LogReaderUtil from "./src/utils/log/log-reader-util.ts";

const SERVICES = Object.values(LOG_SERVICES);
const LOG_API_PLUGIN: Plugin = {
    name: "local-logs",
    configureServer: configureLogMiddleware,
    configurePreviewServer: configureLogMiddleware
};

function sendLogResponse(
    response: ServerResponse,
    status: number,
    payload: string[] | LogPage | { error: string }
): void {
    response.writeHead(status, {
        "Cache-Control": "no-store",
        "Content-Type": "application/json; charset=utf-8",
        "Cross-Origin-Resource-Policy": "same-origin"
    });
    response.end(JSON.stringify(payload));
}

async function readLogs(query: URLSearchParams, response: ServerResponse): Promise<void> {
    const requestedService = query.get("service");
    const service = SERVICES.find((entry) => entry === requestedService);
    const date = query.get("date");
    const requestedPage = query.get("page");
    const page = requestedPage === null ? undefined : Number(requestedPage);

    if (service === undefined || (requestedPage !== null && (date === null || !/^\d+$/.test(requestedPage)))) {
        sendLogResponse(response, 400, { error: "Invalid log query" });
        return;
    }

    let result: string[] | LogPage;
    try {
        result =
            date === null
                ? await LogReaderUtil.listLogDates({ service })
                : await LogReaderUtil.readLogPage({ service, date, page });
    } catch (error) {
        if (error instanceof RangeError) {
            sendLogResponse(response, 400, { error: "Invalid log query" });
            return;
        }

        const code = error instanceof Error && "code" in error ? error.code : undefined;
        if (code === "ENOENT") {
            sendLogResponse(response, 404, { error: "Logs not found" });
            return;
        }

        const reason = code ?? (error instanceof Error ? error.message : "Unknown error");
        console.error("Failed to read local logs", { service, date, page, reason });
        sendLogResponse(response, 500, { error: "Unable to read local logs" });
        return;
    }

    sendLogResponse(response, 200, result);
}

function configureLogMiddleware(server: ViteDevServer | PreviewServer): void {
    const route = `${server.config.base}${LOG_API_PATH}`;
    const middleware: Connect.NextHandleFunction = ({ url, method }, response, next) => {
        if (url !== route && !url?.startsWith(`${route}?`)) {
            next();
            return;
        }

        response.removeHeader("Access-Control-Allow-Origin");
        if (method !== "GET") {
            response.setHeader("Allow", "GET");
            sendLogResponse(response, 405, { error: "Method not allowed" });
            return;
        }

        void readLogs(new URLSearchParams(url.slice(route.length + 1)), response);
    };

    server.middlewares.use(middleware);
}

export default LOG_API_PLUGIN;
