// Account-scoped state for the planner; the cart and checkout remain independent.
const emptyPlan = (ownerId = null) => ({
    ownerId, needs: "", budget: "", result: null, plannedNeeds: "", requestId: null,
});

const STORAGE_KEY = "budgetPlannerSession";

export const loadBudgetPlanner = (storage, userId) => {
    try {
        const saved = JSON.parse(storage?.getItem(STORAGE_KEY) || "null");
        if (userId != null && saved?.ownerId === userId &&
            typeof saved.needs === "string" && typeof saved.budget === "string" &&
            typeof saved.plannedNeeds === "string" &&
            (saved.result === null || (typeof saved.result === "object" &&
                Array.isArray(saved.result.items)))) {
            return {...emptyPlan(userId), needs: saved.needs, budget: saved.budget,
                result: saved.result, plannedNeeds: saved.plannedNeeds};
        }
        storage?.removeItem(STORAGE_KEY);
    } catch {
        // Unavailable or corrupted storage must not break shopping.
    }
    return emptyPlan(userId ?? null);
};

export const persistBudgetPlanner = (storage, state, userId) => {
    try {
        if (userId == null || state.ownerId !== userId ||
            (!state.needs && !state.budget && !state.result)) {
            storage?.removeItem(STORAGE_KEY);
            return;
        }
        const {requestId, ...saved} = state;
        storage?.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
        // Redux still preserves the plan during navigation.
    }
};

export const budgetPlannerReducer = (state = emptyPlan(), action) => {
    switch (action.type) {
        case "LOGIN_USER":
            return emptyPlan(action.payload?.id ?? null);
        case "SESSION_VERIFIED":
            return state.ownerId === action.payload?.id ? state : emptyPlan(action.payload?.id ?? null);
        case "LOG_OUT":
            return emptyPlan();
        case "PLANNER_EDIT":
            if (state.ownerId == null || state.ownerId !== action.ownerId) return state;
            return {...state, needs: action.payload.needs, budget: action.payload.budget};
        case "PLANNER_START":
            if (state.ownerId == null || state.ownerId !== action.ownerId) return state;
            return {...state, requestId: action.requestId};
        case "PLANNER_SUCCESS":
            if (state.ownerId !== action.ownerId || state.requestId !== action.requestId) return state;
            return {...state, result: action.payload, plannedNeeds: action.plannedNeeds, requestId: null};
        case "PLANNER_CANCEL":
            if (state.ownerId !== action.ownerId || state.requestId !== action.requestId) return state;
            return {...state, requestId: null};
        case "PLANNER_CLEAR":
            if (state.ownerId !== action.ownerId) return state;
            return emptyPlan(state.ownerId);
        default:
            return state;
    }
};
