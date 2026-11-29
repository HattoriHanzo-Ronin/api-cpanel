import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import LOG_API_PLUGIN from "./vite.log-api.ts";

export default defineConfig({
    server: {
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
    plugins: [react(), LOG_API_PLUGIN]
});
