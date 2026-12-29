import { configureStore } from "@reduxjs/toolkit";
import { productReducer } from "./ProductReducer";
import { errorReducer } from "./errorReducer";
import { cartReducer } from "./cartReducer";
import { authReducer } from "./authReducer";
import { paymentMethodReducer } from "./paymentMethodReducer";
import { adminReducer } from "./adminReducer";
import { orderReducer } from "./orderReducer";
import { sellerReducer } from "./sellerReducer";
import { budgetPlannerReducer, loadBudgetPlanner, persistBudgetPlanner } from "./budgetPlannerReducer";
import { isShoppingCustomer } from "../../utils/plannerAccess";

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
const cartItems = customer ? readStored("cartItems", []) : [];
const selectUserCheckoutAddress = customer ? readStored("CHECKOUT_ADDRESS", null) : null;
if (!customer) {
    for (const key of ["cartItems", "CHECKOUT_ADDRESS", "client-secret"]) localStorage.removeItem(key);
}

// Reading sessionStorage itself can fail in privacy-restricted browsers.
const plannerStorage = (() => { try {return globalThis.sessionStorage;} catch {return null;} })();

const initialState = {
    budgetPlanner: loadBudgetPlanner(plannerStorage, user?.id),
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
    },
    preloadedState: initialState,
});

let lastPlanner = store.getState().budgetPlanner;
let lastPlannerOwner = store.getState().auth.user?.id;
store.subscribe(() => {
    const {auth, budgetPlanner} = store.getState();
    const ownerId = auth.user?.id;
    if (lastPlanner !== budgetPlanner || lastPlannerOwner !== ownerId) {
        persistBudgetPlanner(plannerStorage, budgetPlanner, ownerId);
        lastPlanner = budgetPlanner;
        lastPlannerOwner = ownerId;
    }
});

export default store;