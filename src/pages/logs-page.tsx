import LogBrowser from "../components/log/log-browser";
import "../styles/pages/logs-page.css";

export default function LogsPage() {
    return (
        <main className="logs-page" aria-label="Logs">
            <LogBrowser />
        </main>
    );
}
