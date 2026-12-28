const initialState = { adminOrder: null, pagination: {}, loading: false, error: null, requestId: null };

export const orderReducer = (state = initialState, action) => {
    switch (action.type) {
        case "LOG_OUT":
        case "LOGIN_USER":
            return initialState;
        case "ORDERS_LOADING":
            return { ...initialState, loading: true, requestId: action.requestId };
        case "GET_ADMIN_ORDERS":
            if (action.requestId !== state.requestId) return state;
            return { ...state, adminOrder: action.payload, pagination: action.pagination, loading: false, error: null };
        case "ORDERS_ERROR":
            if (action.requestId !== state.requestId) return state;
            return { ...state, adminOrder: null, loading: false, error: action.payload };
        default:
            return state;
    }
};
