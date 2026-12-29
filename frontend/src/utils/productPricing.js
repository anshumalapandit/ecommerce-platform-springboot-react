// Send numbers to Spring's numeric DTO fields, never empty input strings.
const isBlank = value => value == null || (typeof value === "string" && value.trim() === "");
const numeric = value => isBlank(value) ? NaN : Number(value);

export const getPricing = (priceValue, discountValue) => {
    const price = numeric(priceValue);
    const discount = isBlank(discountValue) ? 0 : numeric(discountValue);
    if (!Number.isFinite(price) || price < 0)
        throw new Error("Enter a valid non-negative product price.");
    if (!Number.isFinite(discount) || discount < 0 || discount > 100)
        throw new Error("Discount must be between 0 and 100 percent.");
    return {price, discount, specialPrice: price - ((discount * 0.01) * price)};
};

export const normalizeProductPricing = data => {
    const quantity = numeric(data.quantity);
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 2147483647)
        throw new Error("Quantity must be a non-negative whole number.");
    return {...data, ...getPricing(data.price, data.discount), quantity};
};
