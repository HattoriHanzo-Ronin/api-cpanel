import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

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
    devtools: {
        // Remove this `apply` property to enable devtools for build as well
        apply: "serve"
    },
    plugins: [react()]
});
