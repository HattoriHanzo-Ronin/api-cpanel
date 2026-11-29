import { useEffect, useState } from "react";
import type { LogPage, LogRecord } from "../../types/log/log-record";
import type LogResultsProps from "../../types/log/log-results-props";

function LogEntry(props: { readonly record: LogRecord }) {
    const { timestamp, level, service, source, event, message, context, error } = props.record;

    return (
        <article className="log-entry">
            <h2>
                <time dateTime={timestamp} title={timestamp}>
                    {timestamp.slice(0, 19).replace("T", " ")}
                </time>
            </h2>
            <dl>
                <dt>Nivel</dt>
                <dd>{level}</dd>
                <dt>Servicio</dt>
                <dd>{service}</dd>
                <dt>Origen</dt>
                <dd>{source}</dd>
                <dt>Evento</dt>
                <dd>{event}</dd>
                <dt>Mensaje</dt>
                <dd>{message}</dd>
                {context !== undefined && (
                    <>
                        <dt>Contexto</dt>
                        <dd className="log-entry-context">{context}</dd>
                    </>
                )}
            </dl>
            {error !== undefined && (
                <details>
                    <summary>Error</summary>
                    <pre>{JSON.stringify(error, null, 2)}</pre>
                </details>
            )}
        </article>
    );
}

export default function LogResults(props: LogResultsProps) {
    const { service, date, level, readLogPage } = props;
    const [page, setPage] = useState<number>(1);
    const [logPage, setLogPage] = useState<LogPage | null>();

    useEffect(() => {
        let current = true;

        void readLogPage({ service, date, page }).then(
            (loadedPage) => {
                if (current) {
                    setLogPage(loadedPage);
                }
            },
            () => {
                if (current) {
                    setLogPage(null);
                }
            }
        );

        return () => {
            current = false;
        };
    }, [service, date, page, readLogPage]);

    const entries = logPage?.records.flatMap(function renderRecord(record, index) {
        if (level !== null && record.level !== level) {
            return [];
        }

        return <LogEntry key={`${page}:${index}`} record={record} />;
    });
    const nextPage = logPage?.nextPage ?? null;

    function changePage(targetPage: number | null): void {
        if (targetPage === null) {
            return;
        }

        setLogPage(undefined);
        setPage(targetPage);
    }

    return (
        <>
            {logPage === undefined && <p role="status">Cargando registros…</p>}
            {logPage === null && <p role="alert">No se pudieron cargar los registros.</p>}
            {entries?.length === 0 && <p role="status">No hay registros</p>}
            {entries && entries.length > 0 && <div className="log-entries">{entries}</div>}
            {(page > 1 || nextPage !== null) && (
                <nav className="log-pagination" aria-label="Paginación de los registros">
                    <button type="button" disabled={page === 1} onClick={() => changePage(page - 1)}>
                        Anterior
                    </button>
                    <span aria-live="polite">Página {page}</span>
                    <button type="button" disabled={nextPage === null} onClick={() => changePage(nextPage)}>
                        Siguiente
                    </button>
                </nav>
            )}
        </>
    );
}
