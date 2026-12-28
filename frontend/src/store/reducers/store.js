import { configureStore } from "@reduxjs/toolkit";
import { productReducer } from "./ProductReducer";
import { errorReducer } from "./errorReducer";
import { cartReducer } from "./cartReducer";
import { authReducer } from "./authReducer";
import { paymentMethodReducer } from "./paymentMethodReducer";
import { adminReducer } from "./adminReducer";
import { orderReducer } from "./orderReducer";
import { sellerReducer } from "./sellerReducer";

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
const cartItems = readStored("cartItems", []);
const selectUserCheckoutAddress = readStored("CHECKOUT_ADDRESS", null);

const initialState = {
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
    },
    preloadedState: initialState,
});

export default store;