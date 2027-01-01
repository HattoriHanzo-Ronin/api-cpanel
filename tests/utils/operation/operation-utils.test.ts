import assert from "node:assert/strict";
import { test } from "node:test";
import OperationUtils from "../../../src/utils/operation/operation-utils.ts";
import type { SessionUser } from "../../../src/types/auth/session.ts";
import type { DeviceOperation, DeviceOperationItem } from "../../../src/types/operation/operation-record.ts";

const ITEM: DeviceOperationItem = {
    id: "item",
    router_id: "router",
    ctype: "LAN",
    action: "ADD",
    key: null,
    position: 1,
    status: "FAILED"
};
const OPERATION: DeviceOperation = {
    id: "operation",
    device_id: "device",
    type: "UPDATE",
    status: "FAILED",
    created_at: "2026-12-31T12:00:00Z",
    items: [ITEM]
};
const IDENTITY: SessionUser = { id: "actor", username: "operator", roles: ["NET"] };
const FILTERS = { firstId: " device ", secondId: " router ", type: "UPDATE", status: "FAILED" };

test("operation histories require both ADMIN and their functional role, regardless of scope", () => {
    assert.deepEqual(OperationUtils.getViews(null), []);
    assert.deepEqual(OperationUtils.getViews({ ...IDENTITY, roles: ["ADMIN"], scope: ["ADMIN", "FTP", "NET"] }), []);
    assert.deepEqual(OperationUtils.getViews({ ...IDENTITY, roles: ["FTP"] }), []);
    assert.deepEqual(OperationUtils.getViews(IDENTITY), []);
    assert.deepEqual(OperationUtils.getViews({ ...IDENTITY, roles: ["ADMIN", "NET"], scope: ["FTP"] }), ["devices"]);
    assert.deepEqual(OperationUtils.getViews({ ...IDENTITY, roles: ["ADMIN", "FTP"], scope: ["NET"] }), ["ftp"]);
    assert.deepEqual(OperationUtils.getViews({ ...IDENTITY, roles: ["ADMIN", "FTP", "NET"] }), ["devices", "ftp"]);
});

test("manual resolution is limited to failed items belonging to a failed operation with NET access", () => {
    assert.equal(OperationUtils.canResolve({ operation: OPERATION, item: ITEM, sessionUser: IDENTITY }), true);
    assert.equal(OperationUtils.canResolve({ operation: OPERATION, item: ITEM, sessionUser: null }), false);
    assert.equal(
        OperationUtils.canResolve({
            operation: OPERATION,
            item: ITEM,
            sessionUser: { ...IDENTITY, roles: ["ADMIN", "FTP"], scope: ["NET"] }
        }),
        false
    );
    assert.equal(
        OperationUtils.canResolve({
            operation: { ...OPERATION, status: "IN_PROGRESS" },
            item: ITEM,
            sessionUser: IDENTITY
        }),
        false
    );
    assert.equal(
        OperationUtils.canResolve({
            operation: OPERATION,
            item: { ...ITEM, status: "ROLLED_BACK" },
            sessionUser: IDENTITY
        }),
        false
    );
    assert.equal(
        OperationUtils.canResolve({ operation: OPERATION, item: { ...ITEM, id: "unrelated" }, sessionUser: IDENTITY }),
        false
    );
});

test("device filters combine both identifiers, type and status, resetting to page one by default", () => {
    assert.deepEqual(OperationUtils.createSelection({ view: "devices", filters: FILTERS, pageSize: 10 }), {
        view: "devices",
        params: { page: 1, pageSize: 10, deviceId: "device", routerId: "router", type: "UPDATE", status: "FAILED" }
    });
});

test("FTP filters address owners and direct parents without accepting device types or statuses", () => {
    const selection = OperationUtils.createSelection({
        view: "ftp",
        filters: { ...FILTERS, firstId: " owner ", secondId: " parent ", type: "MOVE", status: "QUEUED" },
        pageSize: 25
    });
    assert.deepEqual(selection, {
        view: "ftp",
        params: { page: 1, pageSize: 25, userId: "owner", parentId: "parent", type: "MOVE", status: "QUEUED" }
    });
    const unsupported = OperationUtils.createSelection({
        view: "ftp",
        filters: { ...FILTERS, type: "DOWNLOAD", status: "IN_PROGRESS" },
        pageSize: 25
    });
    assert.equal(unsupported.params.type, undefined);
    assert.equal("status" in unsupported.params && unsupported.params.status, undefined);
    assert.equal("deviceId" in selection.params, false);
});

test("pagination preserves the selected endpoint and applied filters in every view", () => {
    for (const view of ["devices", "ftp"] as const) {
        const selection = OperationUtils.createSelection({ view, filters: FILTERS, pageSize: 50 });
        assert.deepEqual(OperationUtils.changePage({ selection, page: 3 }), {
            view,
            params: { ...selection.params, page: 3 }
        });
        assert.equal(selection.params.page, 1);
    }
});

test("empty filters do not invent UUIDs, types or statuses", () => {
    const selection = OperationUtils.createSelection({
        view: "devices",
        filters: { firstId: " ", secondId: "", type: "", status: "" },
        pageSize: 25
    });
    assert.deepEqual(selection, {
        view: "devices",
        params: { page: 1, pageSize: 25, deviceId: undefined, routerId: undefined, type: undefined, status: undefined }
    });
});
