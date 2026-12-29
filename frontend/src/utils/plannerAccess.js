// Keep the storefront's promotional entry available to guests, but authorization
// to generate a plan is only for a customer account.
export const isShoppingCustomer = user => {
    const roles = user?.roles;
    return Array.isArray(roles) && roles.includes("ROLE_USER") &&
        !roles.includes("ROLE_ADMIN") && !roles.includes("ROLE_SELLER");
};

export const isPlannerCustomer = isShoppingCustomer;
export const showPlannerEntry = user => !user || isShoppingCustomer(user);
export const canBrowseShopping = user => !user || isShoppingCustomer(user);

export const loginDestination = (user, returnTo) =>
    isShoppingCustomer(user) && ["/checkout", "/budget-planner", "/profile/orders"].includes(returnTo)
        ? returnTo : "/";

// The card does not offer buying actions to management accounts. Guests are
// allowed to build a browser-local cart and wishlist. Only customers check out.
export const shoppingAction = ({user, sessionChecking = false, sessionError = false}) => {
    if (sessionChecking || sessionError) return "pending";
    if (!user) return "guest";
    return isShoppingCustomer(user) ? "buy" : "browse";
};
