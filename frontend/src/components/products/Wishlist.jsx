import {useSelector} from "react-redux";
import {Link} from "react-router-dom";
import {FaRegHeart} from "react-icons/fa";
import ProductCard from "../shared/ProductCard";

export default function Wishlist() {
    const items = useSelector(state => state.wishlist.items);
    const products = useSelector(state => state.products.products);
    return (
        <main className="mx-auto max-w-7xl px-4 py-10 sm:px-8">
            <h1 className="flex items-center justify-center gap-3 text-3xl font-bold text-slate-900 sm:text-4xl">
                <FaRegHeart className="text-rose-500" aria-hidden="true" /> Your Wishlist
            </h1>
            <p className="mt-3 text-center text-slate-500">Save favourites in this browser and come back whenever you like.</p>
            {items.length === 0 ? (
                <div className="mt-10 rounded-xl border border-slate-200 bg-slate-50 p-8 text-center">
                    <FaRegHeart aria-hidden="true" className="mx-auto mb-3 text-4xl text-slate-400" />
                    <h2 className="text-xl font-semibold">No favourites yet</h2>
                    <p className="mt-2 text-slate-600">Tap the heart on any product to save it here.</p>
                    <Link to="/products" className="mt-4 inline-block rounded-lg bg-blue-600 px-5 py-3 font-medium text-white">Browse products</Link>
                </div>
            ) : (
                <>
                    <p className="mt-6 text-sm text-slate-500">{items.length} saved {items.length === 1 ? "product" : "products"}. Prices and availability are checked again at checkout.</p>
                    <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {items.map(item => {
                            const current = products?.find(product => product.productId === item.productId);
                            return <ProductCard key={item.productId} {...(current || item)} />;
                        })}
                    </div>
                </>
            )}
        </main>
    );
}
