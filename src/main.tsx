import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App.tsx";
import OperationProvider from "./components/operation-provider";
import ThemeProvider from "./components/theme-provider";
import LogClient from "./utils/log/log-client";
import "./styles/app/shell.css";

const LOG_OPERATIONS = new LogClient();

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
            <ThemeProvider>
                <OperationProvider operations={LOG_OPERATIONS}>
                    <App />
                </OperationProvider>
            </ThemeProvider>
        </BrowserRouter>
    </StrictMode>
);
