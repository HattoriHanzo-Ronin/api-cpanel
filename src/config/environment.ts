import { resolve } from "node:path";
import { env, loadEnvFile } from "node:process";

try {
    loadEnvFile();
} catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) {
        throw error;
    }
}

/**
 * Returns the absolute base directory for local logs
 *
 * @returns {string} Directory containing the service log folders
 */
export default function getLogDirectory(): string {
    const logDirectory = env.LOG_DIRECTORY;
    if (!logDirectory?.trim()) {
        throw new Error("LOG_DIRECTORY is required to access local logs");
    }

    return resolve(logDirectory);
}
