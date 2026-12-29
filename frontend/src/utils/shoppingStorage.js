import {isShoppingCustomer} from "./plannerAccess.js";

export const shoppingOwner = user => user == null ? "guest" :
    isShoppingCustomer(user) && user.id != null ? `customer:${user.id}` : null;

const readItems = (storage, key) => {
    try {
        const value = JSON.parse(storage?.getItem(key) || "[]");
        return Array.isArray(value) ? value.filter(item => item && item.productId != null) : [];
    } catch { return []; }
};

export const readShoppingCart = (storage, user) => {
    const owner = shoppingOwner(user);
    if (!owner) return [];
    try {
        const storedOwner = storage?.getItem("cartOwner");
        // Upgrade an existing signed-in customer's previous cart format.
        if (storedOwner !== owner && !(storedOwner == null && isShoppingCustomer(user))) return [];
        return readItems(storage, "cartItems");
    } catch { return []; }
};

export const saveShoppingCart = (storage, user, items) => {
    try {
        const owner = shoppingOwner(user);
        if (!owner) {
            storage?.removeItem("cartItems");
            storage?.removeItem("cartOwner");
            return;
        }
        storage?.setItem("cartItems", JSON.stringify(Array.isArray(items) ? items : []));
        storage?.setItem("cartOwner", owner);
    } catch { /* Still works in Redux if storage is unavailable. */ }
};

export const readWishlist = (storage, user) => {
    const owner = shoppingOwner(user);
    return owner ? readItems(storage, `wishlist.v1.${owner}`) : [];
};

export const saveWishlist = (storage, user, items) => {
    try {
        const owner = shoppingOwner(user);
        if (owner) storage?.setItem(`wishlist.v1.${owner}`, JSON.stringify(items));
    } catch { /* Browser storage may be unavailable. */ }
};

export const mergeWishlist = (existing, guest) => {
    const merged = new Map();
    for (const item of [...existing, ...guest]) {
        if (item?.productId != null) merged.set(item.productId, item);
    }
    return [...merged.values()];
};
