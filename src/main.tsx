import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import AppContextProvider from "./components/app-context-provider";
import App from "./App.tsx";
import OperationProvider from "./components/operation-provider";
import ThemeProvider from "./components/theme-provider";
import "./styles/app/shell.css";

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
            <ThemeProvider>
                <AppContextProvider>
                    <OperationProvider>
                        <App />
                    </OperationProvider>
                </AppContextProvider>
            </ThemeProvider>
        </BrowserRouter>
    </StrictMode>
);
