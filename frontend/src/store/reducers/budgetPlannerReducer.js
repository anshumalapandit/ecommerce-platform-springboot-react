import { isPlannerCustomer } from "../../utils/plannerAccess.js";

export const plannerOwnerId = user => user == null ? "guest" : isPlannerCustomer(user) ? user.id : null;

// Account-scoped state for the planner; the cart and checkout remain independent.
const emptyPlan = (ownerId = null) => ({
    ownerId, needs: "", budget: "", result: null, plannedNeeds: "", requestId: null, trialUsed: false,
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
                result: saved.result, plannedNeeds: saved.plannedNeeds, trialUsed: userId === "guest" && saved.trialUsed === true};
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
            (!state.needs && !state.budget && !state.result && !state.trialUsed)) {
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
        case "LOGIN_USER": {
            const owner = plannerOwnerId(action.payload);
            const guest = action.guestPlanner;
            if (owner != null && owner !== "guest" && guest?.ownerId === "guest") {
                return {...emptyPlan(owner), needs: guest.needs, budget: guest.budget,
                    plannedNeeds: guest.plannedNeeds, result: guest.result};
            }
            return emptyPlan(owner);
        }
        case "SESSION_VERIFIED": {
            const owner = plannerOwnerId(action.payload);
            return state.ownerId === owner ? state : emptyPlan(owner);
        }
        case "LOG_OUT":
            return emptyPlan("guest");
        case "PLANNER_EDIT":
            if (state.ownerId == null || state.ownerId !== action.ownerId) return state;
            return {...state, needs: action.payload.needs, budget: action.payload.budget};
        case "PLANNER_START":
            if (state.ownerId == null || state.ownerId !== action.ownerId) return state;
            return {...state, requestId: action.requestId};
        case "PLANNER_SUCCESS":
            if (state.ownerId !== action.ownerId || state.requestId !== action.requestId) return state;
            return {...state, result: action.payload, plannedNeeds: action.plannedNeeds, requestId: null,
                trialUsed: state.ownerId === "guest" || state.trialUsed};
        case "PLANNER_TRIAL_USED":
            if (state.ownerId !== "guest" || state.requestId !== action.requestId) return state;
            return {...state, trialUsed: true};
        case "PLANNER_CANCEL":
            if (state.ownerId !== action.ownerId || state.requestId !== action.requestId) return state;
            return {...state, requestId: null};
        case "PLANNER_CLEAR":
            if (state.ownerId !== action.ownerId) return state;
            return {...emptyPlan(state.ownerId), trialUsed: state.trialUsed};
        default:
            return state;
    }
};
