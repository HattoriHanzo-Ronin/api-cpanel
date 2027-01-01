import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { Navigate } from "react-router";
import { useAppContext } from "../components/app-context-provider";
import { useOperationContext } from "../components/operation-provider";
import ConfirmationDialog from "../components/confirmation-dialog";
import {
    DEVICE_OPERATION_TYPES,
    DEVICE_OPERATION_STATUSES,
    FTP_OPERATION_TYPES,
    FTP_OPERATION_STATUSES,
    OPERATION_VIEWS,
    OPERATION_PAGE_SIZE,
    OPERATION_LABELS
} from "../config/operation/operation-record";
import type { ApiError } from "../types/api/api-response";
import type { OperationPage, PersistedOperation } from "../types/operation/operation-record";
import type {
    DeviceResolution,
    OperationEntryProps,
    OperationErrorProps,
    OperationFilters,
    OperationSelection,
    OperationsPageProps
} from "../types/operation/operation-view";
import OperationUtils from "../utils/operation/operation-utils";
import "../styles/pages/operations-page.css";

const VIEWS = Object.values(OPERATION_VIEWS);
const EMPTY_FILTERS: OperationFilters = { firstId: "", secondId: "", type: "", status: "" };
const DATE_FORMATTER = new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "UTC"
});

function getLabel(value: string): string {
    return Object.entries(OPERATION_LABELS).find(([key]) => key === value)?.[1] ?? value;
}

function OperationError(props: OperationErrorProps) {
    const { message, code, details } = props.error;
    const messages = Array.isArray(details) ? details : details ? [details] : [];
    return (
        <div className="operation-error" role="alert">
            <p>
                {message} <small>({code})</small>
            </p>
            {messages.length > 0 && (
                <ul>
                    {messages.map(function renderMessage({ field, message: detail }, index) {
                        return (
                            <li key={`${field ?? "request"}-${index}`}>
                                {field ? `${field}: ` : ""}
                                {detail}
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}

function OperationEntry(props: OperationEntryProps) {
    const { record, sessionUser, onResolve } = props;
    const { id, type, status, created_at, items } = record;
    const device = "device_id" in record ? record : undefined;
    const ftp = "user_id" in record ? record : undefined;
    const { user_id, parent_id, queue_position, items: ftpItems } = ftp ?? {};
    return (
        <article className="operation-entry" aria-label={`Operación ${id}`}>
            <h2>
                <time dateTime={created_at} title={created_at}>
                    {DATE_FORMATTER.format(new Date(created_at)).replace(",", "")}
                </time>
            </h2>
            <dl>
                <dt>ID</dt>
                <dd>{id}</dd>
                <dt>Tipo</dt>
                <dd>
                    <span className="operation-type" data-type={type} title={type}>
                        {getLabel(type)}
                    </span>
                </dd>
                <dt>Estado</dt>
                <dd>
                    <span className="operation-status" data-status={status} title={status}>
                        {getLabel(status)}
                    </span>
                </dd>
                {device && (
                    <>
                        <dt>Dispositivo</dt>
                        <dd>{device.device_id}</dd>
                    </>
                )}
                {ftp && (
                    <>
                        <dt>Usuario</dt>
                        <dd>{user_id}</dd>
                        <dt>Operación padre</dt>
                        <dd>{parent_id ?? "Sin operación padre"}</dd>
                        <dt>Posición en cola</dt>
                        <dd>{queue_position ?? "Sin posición"}</dd>
                    </>
                )}
            </dl>
            <details>
                <summary>Detalle y elementos ({items.length})</summary>
                {items.length === 0 && <p>No hay elementos</p>}
                {device && (
                    <ol className="operation-items">
                        {device.items.map(function renderDeviceItem(item) {
                            const {
                                id: itemId,
                                router_id,
                                ctype,
                                action,
                                key,
                                position,
                                status: itemStatus,
                                old_mac,
                                new_mac
                            } = item;
                            return (
                                <li key={itemId}>
                                    <dl>
                                        <dt>ID del elemento</dt>
                                        <dd>{itemId}</dd>
                                        <dt>Router</dt>
                                        <dd>{router_id}</dd>
                                        <dt>Conexión</dt>
                                        <dd>{ctype}</dd>
                                        <dt>Acción</dt>
                                        <dd>{action ? getLabel(action) : "Sin acción"}</dd>
                                        <dt>Clave</dt>
                                        <dd>{key ?? "Sin clave"}</dd>
                                        <dt>Posición</dt>
                                        <dd>{position}</dd>
                                        <dt>Estado del elemento</dt>
                                        <dd>
                                            <span
                                                className="operation-status"
                                                data-status={itemStatus}
                                                title={itemStatus}
                                            >
                                                {getLabel(itemStatus)}
                                            </span>
                                        </dd>
                                        {old_mac !== undefined && (
                                            <>
                                                <dt>MAC anterior</dt>
                                                <dd>{old_mac}</dd>
                                            </>
                                        )}
                                        {new_mac !== undefined && (
                                            <>
                                                <dt>MAC solicitada</dt>
                                                <dd>{new_mac}</dd>
                                            </>
                                        )}
                                    </dl>
                                    {OperationUtils.canResolve({ operation: device, item, sessionUser }) && (
                                        <button
                                            className="operation-button"
                                            type="button"
                                            onClick={() => onResolve({ operation: device, item })}
                                        >
                                            Marcar como resuelto
                                        </button>
                                    )}
                                </li>
                            );
                        })}
                    </ol>
                )}
                {ftpItems && (
                    <ol className="operation-items">
                        {ftpItems.map(function renderFtpItem({
                            id: itemId,
                            operation_id,
                            source_path,
                            destination_path,
                            status: itemStatus
                        }) {
                            return (
                                <li key={itemId}>
                                    <dl>
                                        <dt>ID del elemento</dt>
                                        <dd>{itemId}</dd>
                                        <dt>Operación</dt>
                                        <dd>{operation_id}</dd>
                                        <dt>Origen</dt>
                                        <dd>{source_path ?? "Sin origen"}</dd>
                                        <dt>Destino</dt>
                                        <dd>{destination_path ?? "Sin destino"}</dd>
                                        <dt>Estado del elemento</dt>
                                        <dd>
                                            <span
                                                className="operation-status"
                                                data-status={itemStatus}
                                                title={itemStatus}
                                            >
                                                {getLabel(itemStatus)}
                                            </span>
                                        </dd>
                                    </dl>
                                </li>
                            );
                        })}
                    </ol>
                )}
            </details>
        </article>
    );
}

export default function OperationsPage(props: OperationsPageProps) {
    const { view } = props;
    const { user: sessionUser } = useAppContext();
    const { executeApiRequest, operationSubscription } = useOperationContext();
    const views = OperationUtils.getViews(sessionUser);
    const [selection, setSelection] = useState<OperationSelection | undefined>(function initialSelection() {
        return view
            ? OperationUtils.createSelection({ view, filters: EMPTY_FILTERS, pageSize: OPERATION_PAGE_SIZE })
            : undefined;
    });
    const [filters, setFilters] = useState<OperationFilters>(EMPTY_FILTERS);
    const [resultPage, setResultPage] = useState<OperationPage<PersistedOperation>>();
    const [revision, setRevision] = useState<number>(0);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<ApiError | null>(null);
    const [subscriptionError, setSubscriptionError] = useState<string | null>(null);
    const [resolution, setResolution] = useState<DeviceResolution | null>(null);
    const [resolving, setResolving] = useState<boolean>(false);
    const [resolutionError, setResolutionError] = useState<ApiError | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const pendingRequest = useRef<Promise<void>>(Promise.resolve());
    const permitted = view !== undefined && views.includes(view);
    const descriptor = VIEWS.find(({ value }) => value === view);
    const entity = descriptor?.entity;
    const page = selection?.params.page ?? 1;
    const ftp = view === OPERATION_VIEWS.FTP.value;
    const types = Object.values(ftp ? FTP_OPERATION_TYPES : DEVICE_OPERATION_TYPES);
    const statuses = Object.values(ftp ? FTP_OPERATION_STATUSES : DEVICE_OPERATION_STATUSES);

    useEffect(() => {
        let current = true;
        async function loadPage(): Promise<void> {
            if (!current || !selection || !permitted) {
                return;
            }

            setLoading(true);
            const result = await executeApiRequest<OperationPage<PersistedOperation>>(function readOperations(client) {
                if (selection.view === "ftp") {
                    return client.listFtpOperations(selection.params);
                }

                return client.listDeviceOperations(selection.params);
            });
            if (!current) {
                return;
            }

            if (!result.success) {
                setError(result.error);
                setLoading(false);
                return;
            }

            if (result.data.data.length === 0 && (selection.params.page ?? 1) > 1) {
                setSelection(OperationUtils.changePage({ selection, page: 1 }));
                setResultPage(undefined);
                return;
            }

            setResultPage(result.data);
            setError(null);
            setLoading(false);
        }

        pendingRequest.current = pendingRequest.current.then(loadPage);
        return () => {
            current = false;
        };
    }, [executeApiRequest, selection, revision, permitted]);

    useEffect(() => {
        if (!permitted || !entity) {
            return undefined;
        }

        operationSubscription.start({
            entity,
            onChange: () => setRevision((value) => value + 1),
            onError: setSubscriptionError
        });
        return () => {
            void operationSubscription.stop();
        };
    }, [operationSubscription, entity, permitted]);

    function updateSelection(next: OperationSelection): void {
        setSelection(next);
        setResultPage(undefined);
        setError(null);
        setLoading(true);
        setNotice(null);
    }

    function applyFilters(event: SubmitEvent<HTMLFormElement>): void {
        event.preventDefault();
        if (view) {
            updateSelection(OperationUtils.createSelection({ view, filters, pageSize: OPERATION_PAGE_SIZE }));
        }
    }

    function changePage(next: number): void {
        if (selection && !loading) {
            updateSelection(OperationUtils.changePage({ selection, page: next }));
        }
    }

    async function resolveItem(): Promise<void> {
        if (!resolution || resolving || !OperationUtils.canResolve({ ...resolution, sessionUser })) {
            return;
        }

        setResolving(true);
        setResolutionError(null);
        try {
            const { operation, item } = resolution;
            const result = await executeApiRequest(function resolveDeviceItem(client) {
                return client.resolveDeviceOperationItem({ id: operation.id, itemId: item.id, resolved: true });
            });
            if (!result.success) {
                setResolutionError(result.error);
                return;
            }

            setResolution(null);
            setNotice("Resolución manual registrada.");
            setRevision((value) => value + 1);
        } finally {
            setResolving(false);
        }
    }

    const defaultView = VIEWS.find(({ value }) => value === views[0]);
    if (!view && defaultView) {
        return <Navigate to={defaultView.path} replace />;
    }

    return (
        <main className="operations-page" aria-label="Operaciones">
            <h1 className="operation-heading">{ftp ? "Operaciones FTP" : "Operaciones de dispositivos"}</h1>
            {!permitted && <p role="alert">No tienes permisos para consultar este historial de operaciones.</p>}
            {permitted && (
                <>
                    <form className="operation-filters" onSubmit={applyFilters}>
                        <div className="operation-filter-field">
                            <label htmlFor="operation-first-id">{ftp ? "Usuario (UUID)" : "Dispositivo (UUID)"}</label>
                            <input
                                id="operation-first-id"
                                value={filters.firstId}
                                onChange={({ currentTarget }) => {
                                    setFilters({ ...filters, firstId: currentTarget.value });
                                }}
                            />
                        </div>
                        <div className="operation-filter-field">
                            <label htmlFor="operation-second-id">
                                {ftp ? "Operación padre (UUID)" : "Router (UUID)"}
                            </label>
                            <input
                                id="operation-second-id"
                                value={filters.secondId}
                                onChange={({ currentTarget }) => {
                                    setFilters({ ...filters, secondId: currentTarget.value });
                                }}
                            />
                        </div>
                        <div className="operation-filter-field">
                            <label htmlFor="operation-type">Tipo</label>
                            <select
                                id="operation-type"
                                data-type={filters.type}
                                value={filters.type}
                                onChange={({ currentTarget }) => setFilters({ ...filters, type: currentTarget.value })}
                            >
                                <option value="">Todos</option>
                                {types.map(function renderType(type) {
                                    return (
                                        <option key={type} value={type} data-type={type}>
                                            {getLabel(type)}
                                        </option>
                                    );
                                })}
                            </select>
                        </div>
                        <div className="operation-filter-field">
                            <label htmlFor="operation-status">Estado</label>
                            <select
                                id="operation-status"
                                data-status={filters.status}
                                value={filters.status}
                                onChange={({ currentTarget }) => {
                                    setFilters({ ...filters, status: currentTarget.value });
                                }}
                            >
                                <option value="">Todos</option>
                                {statuses.map(function renderStatus(status) {
                                    return (
                                        <option key={status} value={status} data-status={status}>
                                            {getLabel(status)}
                                        </option>
                                    );
                                })}
                            </select>
                        </div>
                        <div className="operation-filter-actions">
                            <button className="operation-button" type="submit">
                                Aplicar filtros
                            </button>
                            <button
                                className="operation-button"
                                type="button"
                                onClick={() => {
                                    setFilters(EMPTY_FILTERS);
                                    if (view) {
                                        updateSelection(
                                            OperationUtils.createSelection({
                                                view,
                                                filters: EMPTY_FILTERS,
                                                pageSize: OPERATION_PAGE_SIZE
                                            })
                                        );
                                    }
                                }}
                            >
                                Limpiar filtros
                            </button>
                        </div>
                    </form>
                    {notice && <p role="status">{notice}</p>}
                    {subscriptionError && <p role="status">{subscriptionError}</p>}
                    {error && (
                        <>
                            <OperationError error={error} />
                            <button
                                className="operation-button"
                                type="button"
                                disabled={loading}
                                onClick={() => setRevision((value) => value + 1)}
                            >
                                Reintentar
                            </button>
                        </>
                    )}
                    {loading && <p role="status">Cargando operaciones…</p>}
                    {!loading && resultPage?.data.length === 0 && <p role="status">No hay operaciones</p>}
                    {resultPage && (
                        <>
                            <div className="operation-entries" aria-busy={loading}>
                                {resultPage.data.map(function renderOperation(record) {
                                    return (
                                        <OperationEntry
                                            key={record.id}
                                            record={record}
                                            sessionUser={sessionUser}
                                            onResolve={(selected) => {
                                                setResolution(selected);
                                                setResolutionError(null);
                                            }}
                                        />
                                    );
                                })}
                            </div>
                            <nav className="operation-pagination" aria-label="Paginación de operaciones">
                                <button
                                    className="operation-button"
                                    type="button"
                                    disabled={loading || page <= 1}
                                    onClick={() => changePage(page - 1)}
                                >
                                    Anterior
                                </button>
                                <span>Página {resultPage.page}</span>
                                <button
                                    className="operation-button"
                                    type="button"
                                    disabled={loading || !resultPage.hasMore}
                                    onClick={() => changePage(page + 1)}
                                >
                                    Siguiente
                                </button>
                                <button
                                    className="operation-button"
                                    type="button"
                                    disabled={loading}
                                    onClick={() => setRevision((value) => value + 1)}
                                >
                                    Actualizar
                                </button>
                            </nav>
                        </>
                    )}
                    {resolution && (
                        <ConfirmationDialog
                            title="Confirmar resolución manual"
                            confirmLabel="Marcar como resuelto"
                            pendingLabel="Registrando…"
                            destructive={false}
                            pending={resolving}
                            error={resolutionError?.message ?? null}
                            message={`Confirma que el elemento ${resolution.item.id} de la operación ${resolution.operation.id} ya se ha resuelto manualmente. Esta acción solo registra la resolución; no ejecuta cambios sobre el router.`}
                            onCancel={() => {
                                setResolution(null);
                                setResolutionError(null);
                            }}
                            onConfirm={() => {
                                void resolveItem();
                            }}
                        />
                    )}
                </>
            )}
        </main>
    );
}
