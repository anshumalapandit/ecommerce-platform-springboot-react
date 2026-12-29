import { isShoppingCustomer } from "../../utils/plannerAccess.js";

const initialState = {
    user: null,
    sessionChecking: false,
    sessionError: false,
    address: [],
    clientSecret: null,
    selectedUserCheckoutAddress: null,
}

export const authReducer = (state = initialState, action) => {
    switch (action.type) {
        case "LOGIN_USER":
            return { ...initialState, user: action.payload };
        case "SESSION_CHECKING":
            return { ...state, sessionChecking: true, sessionError: false };
        case "SESSION_VERIFIED":
            if (!isShoppingCustomer(action.payload)) return {...initialState, user: action.payload};
            return { ...state, user: action.payload, sessionChecking: false, sessionError: false };
        case "SESSION_CHECK_ERROR":
            return { ...state, sessionChecking: false, sessionError: true };
        case "USER_ADDRESS":
            return { ...state, address: action.payload };
        case "SELECT_CHECKOUT_ADDRESS":
            return { ...state, selectedUserCheckoutAddress: action.payload };
        case "REMOVE_CHECKOUT_ADDRESS":
            return { ...state, selectedUserCheckoutAddress: null };
        case "CLIENT_SECRET":
            return { ...state, clientSecret: action.payload };
        case "CLEAR_CLIENT_SECRET":
            return { ...state, clientSecret: null };
        case "REMOVE_CLIENT_SECRET_ADDRESS":
            return { ...state, clientSecret: null, selectedUserCheckoutAddress: null };
        case "LOG_OUT":
            return initialState;
             
        default:
            return state;
    }
};