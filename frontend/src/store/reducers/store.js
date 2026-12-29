import { configureStore } from "@reduxjs/toolkit";
import { productReducer } from "./ProductReducer";
import { errorReducer } from "./errorReducer";
import { cartReducer } from "./cartReducer";
import { authReducer } from "./authReducer";
import { paymentMethodReducer } from "./paymentMethodReducer";
import { adminReducer } from "./adminReducer";
import { orderReducer } from "./orderReducer";
import { sellerReducer } from "./sellerReducer";
import { budgetPlannerReducer, loadBudgetPlanner, persistBudgetPlanner, plannerOwnerId } from "./budgetPlannerReducer";
import { isShoppingCustomer } from "../../utils/plannerAccess";
import { wishlistReducer } from "./wishlistReducer";
import { shoppingOwner, readShoppingCart, saveShoppingCart, readWishlist, saveWishlist } from "../../utils/shoppingStorage";

const readStored = (key, fallback) => {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch {
        localStorage.removeItem(key);
        return fallback;
    }
};
const user = readStored("auth", null);
if (user?.jwtToken) {
    delete user.jwtToken;
    localStorage.setItem("auth", JSON.stringify(user));
}
const customer = isShoppingCustomer(user);
const cartItems = readShoppingCart(localStorage, user);
const selectUserCheckoutAddress = customer ? readStored("CHECKOUT_ADDRESS", null) : null;
if (!customer) {
    for (const key of ["CHECKOUT_ADDRESS", "client-secret"]) localStorage.removeItem(key);
    if (user) saveShoppingCart(localStorage, user, []);
}

// Reading sessionStorage itself can fail in privacy-restricted browsers.
const plannerStorage = (() => { try {return globalThis.sessionStorage;} catch {return null;} })();

const initialState = {
    budgetPlanner: loadBudgetPlanner(plannerStorage, plannerOwnerId(user)),
    wishlist: {items: readWishlist(localStorage, user)},
    auth: { user, sessionChecking: !!user, sessionError: false, selectedUserCheckoutAddress: user && !Array.isArray(selectUserCheckoutAddress) ? selectUserCheckoutAddress : null, address: [], clientSecret: null },
    carts: { cart: Array.isArray(cartItems) ? cartItems : [], totalPrice: 0, cartId: null },
};

export const store = configureStore({
    reducer: {
        products: productReducer,
        errors: errorReducer,
        carts: cartReducer,
        auth: authReducer,
        payment: paymentMethodReducer,
        admin: adminReducer,
        order: orderReducer,
        seller: sellerReducer,
        budgetPlanner: budgetPlannerReducer,
        wishlist: wishlistReducer,
    },
    preloadedState: initialState,
});

let lastPlanner = store.getState().budgetPlanner;
let lastPlannerOwner = plannerOwnerId(store.getState().auth.user);
store.subscribe(() => {
    const {auth, budgetPlanner} = store.getState();
    const ownerId = plannerOwnerId(auth.user);
    if (lastPlanner !== budgetPlanner || lastPlannerOwner !== ownerId) {
        persistBudgetPlanner(plannerStorage, budgetPlanner, ownerId);
        lastPlanner = budgetPlanner;
        lastPlannerOwner = ownerId;
    }
});

// The owner marker prevents a persisted customer's cart leaking into a guest or
// management session. Guest cart items are intentionally migrated on customer login.
let lastCart = store.getState().carts.cart;
let lastWishlist = store.getState().wishlist.items;
let lastShopOwner = shoppingOwner(store.getState().auth.user);
store.subscribe(() => {
    const {auth, carts, wishlist} = store.getState();
    const owner = shoppingOwner(auth.user);
    if (lastCart !== carts.cart || lastShopOwner !== owner)
        saveShoppingCart(localStorage, auth.user, carts.cart);
    if (lastWishlist !== wishlist.items || lastShopOwner !== owner)
        saveWishlist(localStorage, auth.user, wishlist.items);
    lastCart = carts.cart;
    lastWishlist = wishlist.items;
    lastShopOwner = owner;
});

export default store;