import test from "node:test";
import assert from "node:assert/strict";
import {shoppingAction} from "../src/utils/plannerAccess.js";
import {cartReducer} from "../src/store/reducers/cartReducer.js";
import {authReducer} from "../src/store/reducers/authReducer.js";

test("shopping actions distinguish guests, verified customers and management roles", () => {
    assert.equal(shoppingAction({user: null}), "login");
    assert.equal(shoppingAction({user: {roles: ["ROLE_USER"]}}), "buy");
    for (const roles of [["ROLE_SELLER"], ["ROLE_ADMIN"], ["ROLE_USER", "ROLE_SELLER"], ["ROLE_USER", "ROLE_ADMIN"]]) {
        assert.equal(shoppingAction({user: {roles}}), "browse");
    }
    assert.equal(shoppingAction({user: {roles: ["ROLE_USER"]}, sessionChecking: true}), "pending");
    assert.equal(shoppingAction({user: {roles: ["ROLE_USER"]}, sessionError: true}), "pending");
});
test("new sign-ins and management verification clear old buyer cart data", () => {
    const state = {cart: [{productId:1}], cartId:7, totalPrice:99};
    for (const action of [
        {type:"LOGIN_USER", payload:{roles:["ROLE_USER"]}},
        {type:"SESSION_VERIFIED", payload:{roles:["ROLE_SELLER"]}},
        {type:"LOG_OUT"}
    ]) assert.deepEqual(cartReducer(state, action), {cart:[], cartId:null, totalPrice:0});
    assert.strictEqual(cartReducer(state,{type:"SESSION_VERIFIED",payload:{roles:["ROLE_USER"]}}),state);
});
test("management verification removes checkout address and payment secret", () => {
    const state = {user:{roles:["ROLE_USER"]}, clientSecret:"secret", address:[{id:1}], selectedUserCheckoutAddress:{id:1}};
    const after = authReducer(state, {type:"SESSION_VERIFIED",payload:{roles:["ROLE_ADMIN"]}});
    assert.equal(after.clientSecret,null);
    assert.equal(after.selectedUserCheckoutAddress,null);
    assert.deepEqual(after.address,[]);
});
