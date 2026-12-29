import ProductImage from "./ProductImage";
import { useState } from "react";
import { FaShoppingCart, FaHeart, FaRegHeart } from "react-icons/fa";
import ProductViewModal from "./ProductViewModal";
import truncateText from "../../utils/truncateText";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { addToCart, toggleWishlist } from "../../store/actions";
import toast from "react-hot-toast";
import { shoppingAction } from "../../utils/plannerAccess";

const ProductCard = ({
        productId,
        productName,
        image,
        description,
        quantity,
        price,
        discount,
        specialPrice,
        about = false,
}) => {
    const [openProductViewModal, setOpenProductViewModal] = useState(false);
    const btnLoader = false;
    const [selectedViewProduct, setSelectedViewProduct] = useState("");
    const isAvailable = quantity && Number(quantity) > 0;
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const action = useSelector(state => shoppingAction(state.auth));
    const isInCart = useSelector(state => state.carts.cart?.some(item => item.productId === productId));
    const isSaved = useSelector(state => state.wishlist.items.some(item => item.productId === productId));
    const canShop = action === "guest" || action === "buy";
    const favouriteProduct = {productId, productName, image, description, quantity, price, discount, specialPrice};

    const handleProductView = (product) => {
        if (!about) {
            setSelectedViewProduct(product);
            setOpenProductViewModal(true);
        }
    };

    const addToCartHandler = (cartItems) => {
        if (canShop) dispatch(addToCart(cartItems, 1, toast));
    };

    return (
        <div className="relative border rounded-lg shadow-xl overflow-hidden transition-shadow duration-300">
            {!about && canShop && (
                <button type="button"
                    onClick={() => dispatch(toggleWishlist(favouriteProduct, toast))}
                    className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white shadow-sm hover:bg-rose-50"
                    aria-label={isSaved ? `Remove ${productName} from wishlist` : `Save ${productName} to wishlist`}
                    aria-pressed={isSaved}
                    title={isSaved ? "Remove from wishlist" : "Save to wishlist"}>
                    {isSaved ? <FaHeart className="text-rose-500" /> : <FaRegHeart className="text-slate-700" />}
                </button>
            )}
            <div onClick={() => {
                handleProductView({
                    id: productId,
                    productName,
                    image,
                    description,
                    quantity,
                    price,
                    discount,
                    specialPrice,
                })
            }} 
                    className="w-full overflow-hidden aspect-3/2">
                <ProductImage
                className="w-full h-full object-contain bg-slate-50 cursor-pointer transition-transform duration-300 transform hover:scale-105"
                src={image}
                alt={productName} />
            </div>
            <div className="p-4">
                <h2 onClick={() => {
                handleProductView({
                    id: productId,
                    productName,
                    image,
                    description,
                    quantity,
                    price,
                    discount,
                    specialPrice,
                })
            }}
                    className="text-lg font-semibold mb-2 cursor-pointer">
                    {truncateText(productName, 50)}
                </h2>
                
                <div className="min-h-20 max-h-20">
                    <p className="text-gray-600 text-sm">
                        {truncateText(description, 80)}
                    </p>
                </div>

            { !about && (
                <div className="flex items-center justify-between">
                {specialPrice ? (
                    <div className="flex flex-col">
                        <span className="text-gray-400 line-through">
                            ${Number(price).toFixed(2)}
                        </span>
                        <span className="text-xl font-bold text-slate-700">
                            ${Number(specialPrice).toFixed(2)}
                        </span>
                    </div>
                ) : (
                    <span className="text-xl font-bold text-slate-700">
                        {"  "}
                        ${Number(price).toFixed(2)}
                    </span>
                )}

                {action !== "browse" && (
                <button
                    disabled={action === "pending" || (!isAvailable && !(canShop && isInCart)) || btnLoader}
                    onClick={() => canShop && isInCart ? navigate("/cart") : addToCartHandler({
                        image,
                        productName,
                        description,
                        specialPrice,
                        price,
                        productId,
                        quantity,
                    })}
                    className={`bg-blue-500 ${isAvailable ? "opacity-100 hover:bg-blue-600" : "opacity-70"}
                        text-white py-2 px-3 rounded-lg items-center transition-colors duration-300 w-36 flex justify-center`}>
                    <FaShoppingCart className="mr-2"/>
                    {canShop && isInCart ? "Go to Cart" : !isAvailable ? "Stock Out" : "Add to Cart"}
                </button>
                )}
                </div>
            )}
                
            </div>
            <ProductViewModal 
                open={openProductViewModal}
                setOpen={setOpenProductViewModal}
                product={selectedViewProduct}
                isAvailable={isAvailable}
            />
        </div>
    )
}

export default ProductCard;