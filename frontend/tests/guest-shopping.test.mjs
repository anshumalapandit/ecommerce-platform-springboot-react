import test from "node:test";
import assert from "node:assert/strict";
import {canBrowseShopping, loginDestination} from "../src/utils/plannerAccess.js";
import {cartReducer} from "../src/store/reducers/cartReducer.js";
import {wishlistReducer} from "../src/store/reducers/wishlistReducer.js";
import {shoppingOwner, readShoppingCart, saveShoppingCart, readWishlist, saveWishlist, mergeWishlist} from "../src/utils/shoppingStorage.js";

const customer = {id: 7, roles: ["ROLE_USER"]};
const seller = {id: 8, roles: ["ROLE_SELLER"]};
const other = {id: 9, roles: ["ROLE_USER"]};
const product = {productId: 1, productName: "Lipstick", quantity: 1};
const storage = () => {
    const data = new Map();
    return {getItem:k => data.get(k) ?? null,setItem:(k,v) => data.set(k,v),removeItem:k => data.delete(k)};
};

test("guest shopping is allowed, seller/admin shopping isn't", () => {
    assert.equal(canBrowseShopping(null), true);
    assert.equal(canBrowseShopping(customer), true);
    assert.equal(canBrowseShopping(seller), false);
    assert.equal(canBrowseShopping({roles:["ROLE_ADMIN"]}), false);
    assert.equal(shoppingOwner(null), "guest");
    assert.equal(shoppingOwner(seller), null);
});

test("cart persists for its owner and doesn't leak to another account", () => {
    const cache = storage();
    saveShoppingCart(cache, null, [product]);
    assert.deepEqual(readShoppingCart(cache, null), [product]);
    assert.deepEqual(readShoppingCart(cache, customer), []);
    saveShoppingCart(cache, customer, [product]);
    assert.deepEqual(readShoppingCart(cache, customer), [product]);
    assert.deepEqual(readShoppingCart(cache, null), []);
    assert.deepEqual(readShoppingCart(cache, other), []);
    saveShoppingCart(cache, seller, [product]);
    assert.deepEqual(readShoppingCart(cache, seller), []);
    assert.deepEqual(readShoppingCart(cache, customer), []);
});

test("guest cart migrates only to a customer at login, never to a seller", () => {
    const state = {cart:[product], cartId:null, totalPrice:0};
    const migrated = cartReducer(state, {type:"LOGIN_USER",payload:customer,guestCart:state.cart});
    assert.deepEqual(migrated.cart,[product]);
    assert.equal(migrated.cartId,null);
    assert.deepEqual(cartReducer(state,{type:"LOGIN_USER",payload:seller,guestCart:[product]}).cart,[]);
});

test("login return destination is safe and only customer checkout is resumed", () => {
    assert.equal(loginDestination(customer,"/checkout"),"/checkout");
    assert.equal(loginDestination(customer,"/budget-planner"),"/budget-planner");
    assert.equal(loginDestination(seller,"/checkout"),"/");
    assert.equal(loginDestination(customer,"https://untrusted.invalid"),"/");
});

test("wishlist toggles items without buying or duplicating products", () => {
    let state = wishlistReducer(undefined,{type:"WISHLIST_TOGGLE",payload:product});
    assert.deepEqual(state.items,[product]);
    state = wishlistReducer(state,{type:"WISHLIST_TOGGLE",payload:product});
    assert.deepEqual(state.items,[]);
});

test("browser-local wishlist is private by account and guest favourites merge on customer login", () => {
    const cache = storage(), second = {productId:2,productName:"Mascara"};
    saveWishlist(cache,null,[product]);
    saveWishlist(cache,customer,[second]);
    assert.deepEqual(readWishlist(cache,null),[product]);
    assert.deepEqual(readWishlist(cache,customer),[second]);
    assert.deepEqual(readWishlist(cache,other),[]);
    assert.deepEqual(readWishlist(cache,seller),[]);
    const merged = mergeWishlist([second], [product,second]);
    assert.deepEqual(merged,[second,product]);
    const state = wishlistReducer(undefined,{type:"LOGIN_USER",payload:customer,wishlistItems:merged});
    assert.deepEqual(state.items,merged);
    assert.deepEqual(wishlistReducer(state,{type:"LOGIN_USER",payload:seller,wishlistItems:merged}).items,[]);
    assert.deepEqual(wishlistReducer(state,{type:"LOG_OUT",guestWishlist:[product]}).items,[product]);
});
