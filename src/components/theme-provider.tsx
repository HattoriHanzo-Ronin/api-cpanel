import { createContext, type PropsWithChildren, useContext, useEffect, useSyncExternalStore } from "react";
import type { ThemeContextValue, ThemeMode } from "../types/theme/theme-context";

const DARK_SCHEME_QUERY = "(prefers-color-scheme: dark)";
const THEME_CONTEXT = createContext<ThemeContextValue>({ mode: "light" });

function subscribe(onStoreChange: () => void): () => void {
    const preference = window.matchMedia(DARK_SCHEME_QUERY);
    preference.addEventListener("change", onStoreChange);

    return () => preference.removeEventListener("change", onStoreChange);
}

function getThemeMode(): ThemeMode {
    return window.matchMedia(DARK_SCHEME_QUERY).matches ? "dark" : "light";
}

export function useTheme(): ThemeContextValue {
    return useContext(THEME_CONTEXT);
}

export default function ThemeProvider(props: PropsWithChildren) {
    const mode = useSyncExternalStore(subscribe, getThemeMode);

    useEffect(() => {
        const favicon = document.querySelector<HTMLLinkElement>("link#favicon");
        if (favicon) {
            favicon.href = `${import.meta.env.BASE_URL}assets/${mode}-favicon.png`;
        }
    }, [mode]);

    return <THEME_CONTEXT.Provider value={{ mode }}>{props.children}</THEME_CONTEXT.Provider>;
}
