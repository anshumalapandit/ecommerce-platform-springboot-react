import {isShoppingCustomer} from "../../utils/plannerAccess.js";

const initialState = {items: []};
export const wishlistReducer = (state = initialState, action) => {
    switch (action.type) {
        case "WISHLIST_TOGGLE":
            return {items: state.items.some(item => item.productId === action.payload.productId)
                ? state.items.filter(item => item.productId !== action.payload.productId)
                : [...state.items, action.payload]};
        case "LOGIN_USER":
            return isShoppingCustomer(action.payload) ? {items: action.wishlistItems ?? []} : initialState;
        case "LOG_OUT":
            return {items: action.guestWishlist ?? []};
        case "SESSION_VERIFIED":
            return isShoppingCustomer(action.payload) ? state : initialState;
        default:
            return state;
    }
};
