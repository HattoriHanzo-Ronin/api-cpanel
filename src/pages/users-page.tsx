import { useEffect, useState } from "react";
import { Link, useOutlet } from "react-router";
import USER_ROLES from "../config/user/user-roles";
import type { User } from "../types/user/user";
import type { UserDetailsContext } from "../types/user/user-details";
import "../styles/pages/users-page.css";

const { ADMINISTRATOR, MEMBER } = USER_ROLES;

function normalizeSearch(value: string): string {
    return value
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .toLowerCase()
        .trim();
}

export default function UsersPage() {
    const [users, setUsers] = useState<readonly User[]>();
    const [search, setSearch] = useState<string>("");
    const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);

    useEffect(() => {
        const samples = [
            { id: "61474652-60ca-4b47-bf4b-1b55fc7244d7", name: "Ana Torres", email: "ana.torres@api-cpanel.com" },
            {
                id: "35bc2cf9-4296-4638-a963-c8b4cdf8922b",
                name: "Carlos Méndez",
                email: "carlos.mendez@api-cpanel.com"
            },
            { id: "31569e3f-6e28-4236-8936-70f44a23a7be", name: "Elena Ruíz", email: "elena.ruiz@api-cpanel.com" },
            { id: "26b08435-4a0a-4ed7-b6b5-8d8e9b3cf7c3", name: "Javier Soto", email: "javier.soto@api-cpanel.com" },
            {
                id: "509f2fea-02a3-4636-9970-b2e1bc5c238c",
                name: "Lucía Herrera",
                email: "lucia.herrera@api-cpanel.com"
            },
            { id: "66caecf7-262f-4711-a36c-b26b8afa43e1", name: "Miguel Bravo", email: "miguel.bravo@api-cpanel.com" }
        ];
        setUsers(
            samples.map(function createUser({ id, name, email }, index) {
                return {
                    id,
                    name,
                    email,
                    role: index === 0 ? ADMINISTRATOR : MEMBER,
                    active: index !== 3,
                    createdAt: new Date(Date.UTC(2026, 10, 29, 8, 10 + index * 6)).toISOString()
                };
            })
        );
    }, []);

    function updateUser(updatedUser: User): void {
        setUsers((currentUsers) => currentUsers?.map((user) => (user.id === updatedUser.id ? updatedUser : user)));
    }

    function removeUsers(userIds: readonly string[]): void {
        const removedIds = new Set(userIds);
        setUsers((currentUsers) => currentUsers?.filter(({ id }) => !removedIds.has(id)));
        setSelectedIds((currentIds) => currentIds.filter((id) => !removedIds.has(id)));
    }

    const details = useOutlet({ users, updateUser, removeUsers } satisfies UserDetailsContext);
    if (details) {
        return details;
    }

    const query = normalizeSearch(search);
    const visibleUsers = query
        ? users?.filter(function matchesSearch({ name, email }) {
              return normalizeSearch(name).includes(query) || normalizeSearch(email).includes(query);
          })
        : users;

    function changeSelection(userId: string, checked: boolean): void {
        setSelectedIds((currentIds) => (checked ? [...currentIds, userId] : currentIds.filter((id) => id !== userId)));
    }

    return (
        <main className="users-page" aria-label="Usuarios">
            <div className="users-toolbar">
                <button
                    className="user-action user-action--primary"
                    type="button"
                    disabled={selectedIds.length === 0}
                    onClick={() => removeUsers(selectedIds)}
                >
                    <span className="user-icon user-icon--trash" aria-hidden="true" />
                    Eliminar seleccionados
                </button>
                <div className="users-search">
                    <span className="user-icon user-icon--search" aria-hidden="true" />
                    <input
                        type="search"
                        aria-label="Buscar usuario"
                        placeholder="Buscar usuario..."
                        value={search}
                        onChange={({ currentTarget }) => setSearch(currentTarget.value)}
                    />
                </div>
            </div>
            {visibleUsers === undefined && <p role="status">Cargando usuarios…</p>}
            {visibleUsers?.length === 0 && <p role="status">No hay usuarios</p>}
            {visibleUsers && visibleUsers.length > 0 && (
                <ul className="users-list">
                    {visibleUsers.map(function renderUser({ id, name }) {
                        return (
                            <li key={id}>
                                <input
                                    type="checkbox"
                                    aria-label={`Seleccionar a ${name}`}
                                    checked={selectedIds.includes(id)}
                                    onChange={({ currentTarget }) => changeSelection(id, currentTarget.checked)}
                                />
                                <Link className="user-list-card" to={id} aria-label={name}>
                                    <dl>
                                        <div>
                                            <dt>ID</dt>
                                            <dd>{id}</dd>
                                        </div>
                                        <div>
                                            <dt>Nombre</dt>
                                            <dd>{name}</dd>
                                        </div>
                                    </dl>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            )}
        </main>
    );
}
