import test from "node:test";
import assert from "node:assert/strict";
import {isPlannerCustomer, showPlannerEntry} from "../src/utils/plannerAccess.js";

test("customer has permission and storefront entry", () => {
    const customer = {roles: ["ROLE_USER"]};
    assert.equal(isPlannerCustomer(customer), true);
    assert.equal(showPlannerEntry(customer), true);
});
test("seller, admin and mixed role accounts cannot access the customer planner", () => {
    for (const roles of [["ROLE_SELLER"], ["ROLE_ADMIN"], ["ROLE_USER", "ROLE_SELLER"], ["ROLE_USER", "ROLE_ADMIN"], []]) {
        assert.equal(isPlannerCustomer({roles}), false);
        assert.equal(showPlannerEntry({roles}), false);
    }
});
test("guest can discover the feature but must log in as customer to use it", () => {
    assert.equal(isPlannerCustomer(null), false);
    assert.equal(showPlannerEntry(null), true);
});
