import { useEffect, useRef, useState } from "react";
import { useOperationContext } from "../components/operation-provider";
import { LOG_LEVELS, LOG_SERVICES } from "../config/log/log-record";
import type { LogDate, LogLevel, LogPage, LogRecord, LogService } from "../types/log/log-record";
import type LogEventSelection from "../types/log/log-event-selection";
import type LogResultsProps from "../types/log/log-results-props";
import "../styles/pages/logs-page.css";

const LEVELS = Object.values(LOG_LEVELS);
const SERVICES = Object.values(LOG_SERVICES);

const MONTH_FORMATTER = new Intl.DateTimeFormat("es-ES", { month: "2-digit", year: "numeric", timeZone: "UTC" });
const DATE_FORMATTER = new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC"
});

function getVisiblePages(page: number, totalPages: number): (number | null)[] {
    const start = Math.max(1, Math.min(page - 1, totalPages - 3));
    const end = Math.min(totalPages, start + 3);
    const pages: (number | null)[] = Array.from({ length: end - start + 1 }, (_, index) => start + index);

    if (start > 1) {
        pages.unshift(1);
    }

    if (start > 2) {
        pages.splice(1, 0, null);
    }

    if (end < totalPages - 1) {
        pages.push(null);
    }

    if (end < totalPages) {
        pages.push(totalPages);
    }

    return pages;
}

async function copyLogJson(record: LogRecord): Promise<boolean> {
    const json = JSON.stringify(record, null, 2);
    const { clipboard } = navigator;
    if (clipboard) {
        const copied = await clipboard.writeText(json).then(
            () => true,
            () => false
        );
        if (copied) {
            return true;
        }
    }

    const focusedElement = document.activeElement;
    const buffer = document.createElement("textarea");
    buffer.className = "log-copy-buffer";
    buffer.value = json;
    buffer.readOnly = true;
    buffer.tabIndex = -1;
    document.body.append(buffer);

    try {
        buffer.focus({ preventScroll: true });
        buffer.select();
        return document.execCommand("copy");
    } catch {
        return false;
    } finally {
        buffer.remove();
        if (focusedElement instanceof HTMLElement) {
            focusedElement.focus({ preventScroll: true });
        }
    }
}

function LogEntry(props: { readonly record: LogRecord }) {
    const { record } = props;
    const { timestamp, level, service, source, event, message, context, error } = record;
    const [copyStatus, setCopyStatus] = useState<string>("");

    async function copyRecord(): Promise<void> {
        const copied = await copyLogJson(record);
        setCopyStatus(copied ? "Copiado" : "No se pudo copiar");
    }

    return (
        <article className="log-entry">
            <div className="log-entry-heading">
                <h2>
                    <time dateTime={timestamp} title={timestamp}>
                        {timestamp.slice(0, 19).replace("T", " ")}
                    </time>
                </h2>
                <span className="log-copy-status" role="status">
                    {copyStatus}
                </span>
                <button
                    className="log-copy-button"
                    type="button"
                    aria-label="Copiar JSON del registro"
                    title="Copiar JSON del registro"
                    onClick={() => {
                        void copyRecord();
                    }}
                >
                    <span className="log-copy-icon" aria-hidden="true" />
                </button>
            </div>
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
            </dl>
            {context !== undefined && (
                <details>
                    <summary>Contexto</summary>
                    <pre>{context}</pre>
                </details>
            )}
            {error !== undefined && (
                <details>
                    <summary>Error</summary>
                    <pre>{JSON.stringify(error, null, 2)}</pre>
                </details>
            )}
        </article>
    );
}

function LogResults(props: LogResultsProps) {
    const { service, date, level, event, executeApiRequest, revision } = props;
    const [page, setPage] = useState<number>(1);
    const queryVersion = useRef<{ page: number; version?: string }>({ page: 1 });
    const pendingRequest = useRef<Promise<void>>(Promise.resolve());
    const [logPage, setLogPage] = useState<LogPage>();
    const [totalPages, setTotalPages] = useState<number>(0);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let current = true;
        async function loadPage(): Promise<void> {
            if (!current) {
                return;
            }

            const knownVersion = queryVersion.current.page === page ? queryVersion.current.version : undefined;
            const result = await executeApiRequest(function readPage(apiClient) {
                return apiClient.readLogPage({
                    service,
                    date,
                    page,
                    level: level ?? undefined,
                    event: event || undefined,
                    knownVersion
                });
            });
            if (!current) {
                return;
            }

            if (!result.success) {
                setError(result.error.message);
                return;
            }

            setError(null);
            const loadedPage = result.data;
            if (loadedPage === null) {
                return;
            }

            const { version, totalPages: loadedTotalPages } = loadedPage;
            queryVersion.current = { page, version };
            setTotalPages(loadedTotalPages);
            const lastPage = Math.max(1, loadedTotalPages);
            if (page > lastPage) {
                setLogPage(undefined);
                setPage(lastPage);
                return;
            }

            setLogPage(loadedPage);
        }

        pendingRequest.current = pendingRequest.current.then(loadPage);

        return () => {
            current = false;
        };
    }, [service, date, page, level, event, executeApiRequest, revision]);

    const recordOccurrences = new Map<string, number>();
    const entries = logPage?.records.map(function renderRecord(record) {
        const recordKey = JSON.stringify(record);
        const occurrence = (recordOccurrences.get(recordKey) ?? 0) + 1;
        recordOccurrences.set(recordKey, occurrence);
        return <LogEntry key={`${recordKey}:${occurrence}`} record={record} />;
    });

    function changePage(targetPage: number): void {
        if (targetPage < 1 || targetPage > totalPages || targetPage === page) {
            return;
        }

        queryVersion.current = { page: targetPage };
        setLogPage(undefined);
        setError(null);
        setPage(targetPage);
    }

    return (
        <>
            {logPage === undefined && error === null && <p role="status">Cargando registros…</p>}
            {error !== null && <p role="alert">{error}</p>}
            {entries?.length === 0 && <p role="status">No hay registros</p>}
            {entries && entries.length > 0 && <div className="log-entries">{entries}</div>}
            {totalPages > 1 && (
                <nav className="log-pagination" aria-label="Paginación de los registros">
                    <button type="button" disabled={page === 1} onClick={() => changePage(page - 1)}>
                        Anterior
                    </button>
                    {getVisiblePages(page, totalPages).map(function renderPage(pageNumber, index) {
                        if (pageNumber === null) {
                            return (
                                <span key={`gap-${index}`} aria-hidden="true">
                                    …
                                </span>
                            );
                        }

                        return (
                            <button
                                key={pageNumber}
                                type="button"
                                aria-label={`Página ${pageNumber}`}
                                aria-current={pageNumber === page ? "page" : undefined}
                                onClick={() => changePage(pageNumber)}
                            >
                                {pageNumber}
                            </button>
                        );
                    })}
                    <button type="button" disabled={page >= totalPages} onClick={() => changePage(page + 1)}>
                        Siguiente
                    </button>
                </nav>
            )}
        </>
    );
}

export default function LogsPage() {
    const { executeApiRequest, logSubscription } = useOperationContext();
    const pendingDatesRequest = useRef<Promise<void>>(Promise.resolve());
    const [revision, setRevision] = useState<number>(0);
    const [error, setError] = useState<string | null>(null);
    const [subscriptionError, setSubscriptionError] = useState<string | null>(null);
    const [service, setService] = useState<LogService>(LOG_SERVICES.MAIN_API);
    const [dates, setDates] = useState<readonly LogDate[]>();
    const [selectedMonth, setSelectedMonth] = useState<string>();
    const [selectedDate, setSelectedDate] = useState<string>();
    const [selectedEvent, setSelectedEvent] = useState<LogEventSelection>();
    const [level, setLevel] = useState<LogLevel | null>(null);

    useEffect(() => {
        let current = true;
        async function loadDates(): Promise<void> {
            if (!current) {
                return;
            }

            const result = await executeApiRequest((apiClient) => apiClient.listLogDates({ service }));
            if (!current) {
                return;
            }

            if (result.success) {
                setDates(result.data.dates);
                setError(null);
            } else {
                setError(result.error.message);
            }
        }

        pendingDatesRequest.current = pendingDatesRequest.current.then(loadDates);

        return () => {
            current = false;
        };
    }, [executeApiRequest, service, revision]);

    useEffect(() => {
        logSubscription.start({
            entity: "logs",
            service,
            onChange: () => setRevision((value) => value + 1),
            onError: setSubscriptionError
        });
        return () => {
            void logSubscription.stop();
        };
    }, [logSubscription, service]);

    const months = [...new Set(dates?.map(({ date: availableDate }) => availableDate.slice(0, 7)))];
    const month = selectedMonth && months.includes(selectedMonth) ? selectedMonth : (months[0] ?? "");
    const datesInMonth = dates?.filter(({ date: availableDate }) => availableDate.startsWith(`${month}-`)) ?? [];
    const selectedDay =
        datesInMonth.find(({ date: availableDate }) => availableDate === selectedDate) ?? datesInMonth[0];
    const { date = "", events = [] } = selectedDay ?? {};
    const event = selectedEvent?.date === date ? selectedEvent.event : "";

    function changeService(nextService: LogService | undefined): void {
        if (nextService === undefined || nextService === service) {
            return;
        }

        setService(nextService);
        setDates(undefined);
        setError(null);
        setSubscriptionError(null);
        setSelectedMonth(undefined);
        setSelectedDate(undefined);
        setSelectedEvent(undefined);
        setLevel(null);
    }

    function changeMonth(nextMonth: string): void {
        setSelectedMonth(nextMonth);
        setSelectedDate(undefined);
        setSelectedEvent(undefined);
    }

    function changeDate(nextDate: string): void {
        setSelectedDate(nextDate);
        setSelectedEvent(undefined);
    }

    return (
        <main className="logs-page" aria-label="Logs">
            <div className="log-filters">
                <div className="log-filter-fields">
                    <div className="log-filter-field">
                        <label htmlFor="log-service">Servicio</label>
                        <select
                            id="log-service"
                            value={service}
                            onChange={({ currentTarget }) => changeService(SERVICES[currentTarget.selectedIndex])}
                        >
                            {SERVICES.map(function renderService(serviceOption) {
                                return (
                                    <option key={serviceOption} value={serviceOption}>
                                        {serviceOption}
                                    </option>
                                );
                            })}
                        </select>
                    </div>
                    <div className="log-filter-field">
                        <label htmlFor="log-month">Mes</label>
                        <select
                            id="log-month"
                            value={month}
                            disabled={months.length === 0}
                            onChange={({ currentTarget }) => changeMonth(currentTarget.value)}
                        >
                            {months.length === 0 && <option value="">Sin meses</option>}
                            {months.map(function renderMonth(availableMonth) {
                                return (
                                    <option key={availableMonth} value={availableMonth}>
                                        {MONTH_FORMATTER.format(new Date(`${availableMonth}-01`))}
                                    </option>
                                );
                            })}
                        </select>
                    </div>
                    <div className="log-filter-field">
                        <label htmlFor="log-date">Fecha (UTC)</label>
                        <select
                            id="log-date"
                            value={date}
                            disabled={datesInMonth.length === 0}
                            onChange={({ currentTarget }) => changeDate(currentTarget.value)}
                        >
                            {datesInMonth.length === 0 && <option value="">Sin fechas</option>}
                            {datesInMonth.map(function renderDate({ date: availableDate }) {
                                return (
                                    <option key={availableDate} value={availableDate}>
                                        {DATE_FORMATTER.format(new Date(availableDate))}
                                    </option>
                                );
                            })}
                        </select>
                    </div>
                    <div className="log-filter-field">
                        <label htmlFor="log-event">Evento</label>
                        <select
                            id="log-event"
                            value={event}
                            disabled={!date || (events.length === 0 && !event)}
                            onChange={({ currentTarget }) => setSelectedEvent({ date, event: currentTarget.value })}
                        >
                            <option value="">Todos</option>
                            {event && !events.includes(event) && <option value={event}>{event}</option>}
                            {events.map(function renderEvent(availableEvent) {
                                return (
                                    <option key={availableEvent} value={availableEvent}>
                                        {availableEvent}
                                    </option>
                                );
                            })}
                        </select>
                    </div>
                </div>
                <div className="log-levels" role="group" aria-label="Nivel">
                    <button type="button" aria-pressed={level === null} onClick={() => setLevel(null)}>
                        Todos
                    </button>
                    {LEVELS.map(function renderLevel(levelOption) {
                        return (
                            <button
                                key={levelOption}
                                type="button"
                                data-level={levelOption}
                                aria-pressed={level === levelOption}
                                onClick={() => setLevel(levelOption)}
                            >
                                {levelOption}
                            </button>
                        );
                    })}
                </div>
            </div>
            {dates === undefined && error === null && <p role="status">Cargando fechas…</p>}
            {error !== null && <p role="alert">{error}</p>}
            {subscriptionError !== null && <p role="status">{subscriptionError}</p>}
            {dates?.length === 0 && <p role="status">No hay registros</p>}
            {date && (
                <LogResults
                    key={JSON.stringify([service, date, level, event])}
                    service={service}
                    date={date}
                    level={level}
                    event={event}
                    executeApiRequest={executeApiRequest}
                    revision={revision}
                />
            )}
        </main>
    );
}
