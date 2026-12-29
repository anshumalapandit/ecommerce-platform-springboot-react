import test from "node:test";
import assert from "node:assert/strict";
import {getPricing, normalizeProductPricing} from "../src/utils/productPricing.js";

test("blank discount is sent as a number and special price is calculated", () => {
    const product = normalizeProductPricing({productName: "Laptop", price: "1000000", quantity: "3", discount: "", specialPrice: ""});
    assert.deepEqual(product, {productName: "Laptop", price: 1000000, quantity: 3, discount: 0, specialPrice: 1000000});
});
test("special price is derived from price and discount, not user input", () => {
    assert.deepEqual(getPricing("1000000", "20"), {price: 1000000, discount: 20, specialPrice: 800000});
    assert.equal(normalizeProductPricing({price: "100", discount: "25", quantity: "1", specialPrice: 999}).specialPrice, 75);
    assert.equal(getPricing("100", "100").specialPrice, 0);
});
test("invalid numeric inputs are rejected before the API call", () => {
    for (const price of ["", "-1", "Infinity", "invalid"]) assert.throws(() => getPricing(price, "0"));
    for (const discount of ["-1", "101", "NaN"]) assert.throws(() => getPricing("50", discount));
    for (const quantity of ["", "-1", "1.5", "999999999999"]) assert.throws(() => normalizeProductPricing({price: "20", discount: "", quantity}));
});
