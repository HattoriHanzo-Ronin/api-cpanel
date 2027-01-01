import USER_ROLES from "../../config/user/user-roles.ts";
import {
    DEVICE_OPERATION_TYPES,
    DEVICE_OPERATION_STATUSES,
    FTP_OPERATION_TYPES,
    FTP_OPERATION_STATUSES,
    OPERATION_VIEWS
} from "../../config/operation/operation-record.ts";
import type { SessionUser } from "../../types/auth/session.ts";
import type { OperationView } from "../../types/operation/operation-record.ts";
import type {
    DeviceResolutionParams,
    OperationQueryParams,
    OperationPageSelection,
    OperationSelection
} from "../../types/operation/operation-view.ts";

/**
 * Persisted operation permissions and filter construction
 *
 * @author HattoriHanzo-Ronin
 */
export default class OperationUtils {
    /**
     * Returns operation views permitted by the complete authenticated identity
     *
     * @param sessionUser Complete authenticated identity
     * @returns Authorized operation histories
     */
    static getViews(sessionUser: SessionUser | null): readonly OperationView[] {
        const { roles = [] } = sessionUser ?? {};
        const { ADMIN, NET, FTP } = USER_ROLES;
        const { DEVICES, FTP: FTP_VIEW } = OPERATION_VIEWS;
        const views: OperationView[] = [];
        if (roles.includes(ADMIN) && roles.includes(NET)) {
            views.push(DEVICES.value);
        }

        if (roles.includes(ADMIN) && roles.includes(FTP)) {
            views.push(FTP_VIEW.value);
        }

        return views;
    }

    /**
     * Returns whether a failed device action can be marked manually resolved
     *
     * @param params.operation Complete persisted operation
     * @param params.item Complete device action
     * @param params.sessionUser Complete authenticated identity
     * @returns Manual resolution availability
     */
    static canResolve(params: DeviceResolutionParams): boolean {
        const {
            operation: { status: operationStatus, items },
            item: { status: itemStatus, id: itemId },
            sessionUser
        } = params;
        const { FAILED } = DEVICE_OPERATION_STATUSES;
        return (
            Boolean(sessionUser?.roles.includes(USER_ROLES.NET)) &&
            operationStatus === FAILED &&
            itemStatus === FAILED &&
            items.some(({ id }) => id === itemId)
        );
    }

    /**
     * Returns only filters supported by the selected operation endpoint
     *
     * @param params.view Selected authorized view
     * @param params.filters Complete filter draft
     * @param params.page Requested page, starting at one
     * @param params.pageSize Operations per page
     * @returns Endpoint selection and query
     */
    static createSelection(params: OperationQueryParams): OperationSelection {
        const { view, filters, page = 1, pageSize } = params;
        const { firstId, secondId, type, status } = filters;
        if (view === OPERATION_VIEWS.FTP.value) {
            return {
                view,
                params: {
                    page,
                    pageSize,
                    userId: firstId.trim() || undefined,
                    parentId: secondId.trim() || undefined,
                    type: Object.values(FTP_OPERATION_TYPES).find((value) => value === type),
                    status: Object.values(FTP_OPERATION_STATUSES).find((value) => value === status)
                }
            };
        }

        const query = {
            page,
            pageSize,
            deviceId: firstId.trim() || undefined,
            routerId: secondId.trim() || undefined,
            type: Object.values(DEVICE_OPERATION_TYPES).find((value) => value === type)
        };
        return {
            view,
            params: { ...query, status: Object.values(DEVICE_OPERATION_STATUSES).find((value) => value === status) }
        };
    }

    /**
     * Returns another page while preserving the endpoint and applied filters
     *
     * @param params.selection Complete endpoint selection and query
     * @param params.page Requested page
     * @returns Updated endpoint selection
     */
    static changePage(params: OperationPageSelection): OperationSelection {
        const { selection, page } = params;
        if (selection.view === "ftp") {
            return { view: selection.view, params: { ...selection.params, page } };
        }

        return { view: selection.view, params: { ...selection.params, page } };
    }
}
