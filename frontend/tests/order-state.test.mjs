import test from "node:test";
import assert from "node:assert/strict";
import { orderReducer } from "../src/store/reducers/orderReducer.js";
import { authReducer } from "../src/store/reducers/authReducer.js";

test("logging out clears data and stale responses cannot reinsert it", () => {
  let state = orderReducer(undefined, { type: "ORDERS_LOADING", requestId: "first" });
  state = orderReducer(state, { type: "GET_ADMIN_ORDERS", requestId: "first", payload: [{ orderId: 1 }], pagination: {} });
  assert.equal(state.adminOrder.length, 1);
  state = orderReducer(state, { type: "LOG_OUT" });
  assert.equal(state.adminOrder, null);
  state = orderReducer(state, { type: "GET_ADMIN_ORDERS", requestId: "first", payload: [{ orderId: 1 }], pagination: {} });
  assert.equal(state.adminOrder, null);
});
test("only latest dashboard order request populates the page", () => {
  let state = orderReducer(undefined, { type: "ORDERS_LOADING", requestId: "first" });
  state = orderReducer(state, { type: "ORDERS_LOADING", requestId: "second" });
  state = orderReducer(state, { type: "GET_ADMIN_ORDERS", requestId: "first", payload: [{ orderId: 1 }], pagination: {} });
  assert.equal(state.adminOrder, null);
  state = orderReducer(state, { type: "GET_ADMIN_ORDERS", requestId: "second", payload: [{ orderId: 2 }], pagination: {} });
  assert.equal(state.adminOrder[0].orderId, 2);
});
test("logout clears checkout address and client secret", () => {
  const previous = { user: { id: 1 }, address: [{ id: 1 }], clientSecret: "test", selectedUserCheckoutAddress: { addressId: 1 } };
  const state = authReducer(previous, { type: "LOG_OUT" });
  assert.deepEqual(state.address, []);
  assert.equal(state.clientSecret, null);
  assert.equal(state.selectedUserCheckoutAddress, null);
  assert.equal(state.user, null);
});
