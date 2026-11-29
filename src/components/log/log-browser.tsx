import { useEffect, useState } from "react";
import { LOG_LEVELS, LOG_SERVICES } from "../../config/log/log-record";
import type { LogLevel, LogService } from "../../types/log/log-record";
import { useOperationContext } from "../operation-provider";
import LogResults from "./log-results";

const LEVELS = Object.values(LOG_LEVELS);
const SERVICES = Object.values(LOG_SERVICES);
const MONTH_FORMATTER = new Intl.DateTimeFormat("es-ES", { month: "2-digit", year: "numeric", timeZone: "UTC" });
const DATE_FORMATTER = new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC"
});

export default function LogBrowser() {
    const operations = useOperationContext();
    const [service, setService] = useState<LogService>(LOG_SERVICES.MAIN_API);
    const [dates, setDates] = useState<string[] | null>();
    const [selectedMonth, setSelectedMonth] = useState<string>();
    const [selectedDate, setSelectedDate] = useState<string>();
    const [level, setLevel] = useState<LogLevel | null>(null);

    useEffect(() => {
        if (!operations) {
            return undefined;
        }

        let current = true;

        void operations.listLogDates({ service }).then(
            (availableDates) => {
                if (current) {
                    setDates(availableDates);
                }
            },
            () => {
                if (current) {
                    setDates(null);
                }
            }
        );

        return () => {
            current = false;
        };
    }, [operations, service]);

    const months = [...new Set(dates?.map((availableDate) => availableDate.slice(0, 7)))];
    const month = selectedMonth ?? months[0] ?? "";
    const datesInMonth = dates?.filter((availableDate) => availableDate.startsWith(`${month}-`)) ?? [];
    const date = selectedDate ?? datesInMonth[0] ?? "";

    function changeService(nextService: LogService | undefined): void {
        if (nextService === undefined || nextService === service) {
            return;
        }

        setService(nextService);
        setDates(undefined);
        setSelectedMonth(undefined);
        setSelectedDate(undefined);
        setLevel(null);
    }

    function changeMonth(nextMonth: string): void {
        setSelectedMonth(nextMonth);
        setSelectedDate(undefined);
    }

    return (
        <>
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
                            onChange={({ currentTarget }) => setSelectedDate(currentTarget.value)}
                        >
                            {datesInMonth.length === 0 && <option value="">Sin fechas</option>}
                            {datesInMonth.map(function renderDate(availableDate) {
                                return (
                                    <option key={availableDate} value={availableDate}>
                                        {DATE_FORMATTER.format(new Date(availableDate))}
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
                                aria-pressed={level === levelOption}
                                onClick={() => setLevel(levelOption)}
                            >
                                {levelOption}
                            </button>
                        );
                    })}
                </div>
            </div>
            {!operations && <p role="status">La lectura de logs aún no está conectada.</p>}
            {operations && dates === undefined && <p role="status">Cargando fechas…</p>}
            {operations && dates === null && <p role="alert">No se pudieron cargar las fechas del servicio.</p>}
            {operations && dates?.length === 0 && <p role="status">No hay registros</p>}
            {operations && date && (
                <LogResults
                    key={`${service}:${date}`}
                    service={service}
                    date={date}
                    level={level}
                    readLogPage={operations.readLogPage}
                />
            )}
        </>
    );
}
