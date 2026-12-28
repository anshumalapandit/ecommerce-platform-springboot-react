const initialState = {
    analytics: {},
};

export const adminReducer = (state = initialState, action) => {
    switch (action.type) {
        case "LOGIN_USER":
        case "LOG_OUT":
            return initialState;
        case "FETCH_ANALYTICS":
            return {
                ...state,
                analytics: action.payload,
            };
            
        default:
            return state;
    }
};
