import { useEffect, useState } from "react";

const placeholder = "/product-placeholder.svg";
const ProductImage = ({ src, alt, ...props }) => {
    const normalize = (image) => !image || image === "default.png"
        ? placeholder
        : /^https?:\/\//i.test(image) || image.startsWith("/")
            ? image
            : (import.meta.env.VITE_BACK_END_URL || "") + "/images/" + encodeURIComponent(image);
    const [source, setSource] = useState(() => normalize(src));
    useEffect(() => { setSource(normalize(src)); }, [src]);

    return <img {...props} src={source} alt={alt || "Product"} onError={() => {
        if (source !== placeholder) setSource(placeholder);
    }} />;
};
export default ProductImage;
