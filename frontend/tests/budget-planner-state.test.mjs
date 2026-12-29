import test from "node:test";
import assert from "node:assert/strict";
import {budgetPlannerReducer as reduce, loadBudgetPlanner, persistBudgetPlanner} from "../src/store/reducers/budgetPlannerReducer.js";

const ownerId = 7;
const result = {mode: "ai", budget: 1000, total: 949, remainingBudget: 51, items: [{productId: 1}]};
const loggedIn = () => reduce(undefined, {type: "LOGIN_USER", payload: {id: ownerId, roles: ["ROLE_USER"]}});
const generate = () => {
    let state = reduce(loggedIn(), {type: "PLANNER_EDIT", ownerId, payload: {needs: "makeup", budget: "1000"}});
    state = reduce(state, {type: "PLANNER_START", ownerId, requestId: "first"});
    return reduce(state, {type: "PLANNER_SUCCESS", ownerId, requestId: "first", payload: result, plannedNeeds: "makeup"});
};
const storage = () => {
    const values = new Map();
    return {getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k)};
};

test("cart and navigation actions do not discard the shopping plan", () => {
    const previous = generate();
    const state = reduce(previous, {type: "ADD_CART", payload: {productId: 1}});
    assert.strictEqual(state, previous);
    assert.deepEqual(state.result, result);
    assert.equal(state.plannedNeeds, "makeup");
});

test("form edits and failed replacements preserve the previous valid plan", () => {
    let state = reduce(generate(), {type: "PLANNER_EDIT", ownerId, payload: {needs: "headphones", budget: "2000"}});
    state = reduce(state, {type: "PLANNER_START", ownerId, requestId: "replacement"});
    state = reduce(state, {type: "PLANNER_CANCEL", ownerId, requestId: "replacement"});
    assert.deepEqual(state.result, result);
    assert.equal(state.needs, "headphones");
    state = reduce(state, {type: "PLANNER_START", ownerId, requestId: "new"});
    const next = {...result, budget: 2000, total: 1800};
    state = reduce(state, {type: "PLANNER_SUCCESS", ownerId, requestId: "new", plannedNeeds: "headphones", payload: next});
    assert.deepEqual(state.result, next);
    assert.equal(state.plannedNeeds, "headphones");
});

test("refresh restores same-user plan without restoring a pending request", () => {
    const cache = storage();
    const state = reduce(generate(), {type: "PLANNER_START", ownerId, requestId: "pending"});
    persistBudgetPlanner(cache, state, ownerId);
    const restored = loadBudgetPlanner(cache, ownerId);
    assert.deepEqual(restored.result, result);
    assert.equal(restored.requestId, null);
    assert.strictEqual(reduce(restored, {type:"SESSION_VERIFIED", payload:{id: ownerId, roles: ["ROLE_USER"]}}), restored);
    assert.equal(loadBudgetPlanner(cache, 8).result, null);
    assert.equal(loadBudgetPlanner(cache, ownerId).result, null);
});

test("clear, logout and login remove plan; late responses cannot restore it", () => {
    const cache = storage();
    let state = reduce(generate(), {type: "PLANNER_START", ownerId, requestId: "late"});
    const late = {type: "PLANNER_SUCCESS", ownerId, requestId: "late", payload: result, plannedNeeds: "makeup"};
    state = reduce(state, {type: "PLANNER_CLEAR", ownerId});
    assert.equal(reduce(state, late).result, null);
    state = generate();
    persistBudgetPlanner(cache, state, ownerId);
    state = reduce(state, {type: "LOG_OUT"});
    persistBudgetPlanner(cache, state, null);
    assert.equal(loadBudgetPlanner(cache, ownerId).result, null);
    state = reduce(state, {type: "LOGIN_USER", payload: {id: ownerId, roles: ["ROLE_USER"]}});
    assert.equal(reduce(state, late).result, null);
    assert.equal(state.needs, "");
});

test("corrupt or denied storage falls back to empty plan", () => {
    const cache = storage();
    cache.setItem("budgetPlannerSession", "{broken");
    assert.equal(loadBudgetPlanner(cache, ownerId).result, null);
    const denied = { getItem() {throw Error("denied");}, setItem() {throw Error("denied");} };
    assert.equal(loadBudgetPlanner(denied, ownerId).ownerId, ownerId);
    assert.doesNotThrow(() => persistBudgetPlanner(denied, generate(), ownerId));
});
