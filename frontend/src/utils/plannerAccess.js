// Keep the storefront's promotional entry available to guests, but authorization
// to generate a plan is only for a customer account.
export const isPlannerCustomer = user => {
    const roles = user?.roles;
    return Array.isArray(roles) && roles.includes("ROLE_USER") &&
        !roles.includes("ROLE_ADMIN") && !roles.includes("ROLE_SELLER");
};

export const showPlannerEntry = user => !user || isPlannerCustomer(user);
