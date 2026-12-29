import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { FaMagic, FaShoppingCart, FaWallet } from "react-icons/fa";
import toast from "react-hot-toast";
import api from "../../api/api";
import { addToCart } from "../../store/actions";
import ProductImage from "../shared/ProductImage";
import { plannerOwnerId } from "../../store/reducers/budgetPlannerReducer";

const currency = value => new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD",
}).format(Number(value));

const examples = [
    {label: "Everyday makeup", needs: "Everyday makeup with lipstick and mascara", budget: "1000"},
    {label: "Wireless headphones", needs: "Wireless headphones", budget: "2000"},
];

const BudgetPlanner = () => {
    const {needs, budget, result, plannedNeeds, trialUsed} = useSelector(state => state.budgetPlanner);
    const ownerId = useSelector(state => plannerOwnerId(state.auth.user));
    const isGuest = ownerId === "guest";
    const [guestLimitReached, setGuestLimitReached] = useState(false);
    const needsLogin = isGuest && (trialUsed || guestLimitReached);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const activeRequest = useRef(null);
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const cart = useSelector(state => state.carts.cart);

    useEffect(() => () => {
        const active = activeRequest.current;
        if (active) {
            active.controller.abort();
            dispatch({type: "PLANNER_CANCEL", ownerId, requestId: active.requestId});
        }
    }, [dispatch, ownerId]);

    const edit = (nextNeeds, nextBudget) => {
        dispatch({type: "PLANNER_EDIT", ownerId, payload: {needs: nextNeeds, budget: nextBudget}});
        setError("");
    };

    const clear = () => {
        const active = activeRequest.current;
        active?.controller.abort();
        activeRequest.current = null;
        dispatch({type: "PLANNER_CLEAR", ownerId});
        setLoading(false);
        setError("");
    };

    const generate = async event => {
        event.preventDefault();
        if (loading) return;
        if (needsLogin) {
            navigate("/login", {state: {returnTo: "/budget-planner"}});
            return;
        }
        setError("");

        const amount = Number(budget);
        if (!needs.trim() || needs.trim().length > 300 || !Number.isFinite(amount)
            || amount < 0.01 || amount > 1000000 || !/^\d+(?:\.\d{1,2})?$/.test(budget)) {
            setError("Enter your shopping needs and a valid budget of $0.01 to $1,000,000.");
            return;
        }

        const controller = new AbortController();
        const requestId = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
        activeRequest.current?.controller.abort();
        activeRequest.current = {controller, requestId};
        dispatch({type: "PLANNER_START", ownerId, requestId});
        setLoading(true);
        try {
            const {data} = await api.post(isGuest ? "/public/ai/budget-preview" : "/ai/budget-plan",
                {needs: needs.trim(), budget: amount},
                {signal: controller.signal, timeout: 45000}
            );
            if (!controller.signal.aborted)
                dispatch({type: "PLANNER_SUCCESS", ownerId, requestId,
                    plannedNeeds: needs.trim(), payload: data});
        } catch (err) {
            if (controller.signal.aborted) return;
            const body = err.response?.data;
            if (isGuest && body?.code === "GUEST_TRIAL_USED")
                dispatch({type: "PLANNER_TRIAL_USED", ownerId, requestId});
            if (isGuest && body?.code === "GUEST_TRIAL_QUOTA") setGuestLimitReached(true);
            setError(body?.message || body?.budget || body?.needs ||
                "Could not build your plan. Please try again in a moment.");
        } finally {
            if (activeRequest.current?.controller === controller) {
                activeRequest.current = null;
                dispatch({type: "PLANNER_CANCEL", ownerId, requestId});
                if (!controller.signal.aborted) setLoading(false);
            }
        }
    };

    const addItem = item => {
        const alreadyInCart = cart?.some(product => product.productId === item.productId);
        if (alreadyInCart) {
            navigate("/cart");
            return;
        }
        // Reuse the existing cart flow. Checkout continues validating current stock and prices.
        const {stockQuantity, quantity, reason, categoryName, lineTotal, ...product} = item;
        dispatch(addToCart({...product, quantity: stockQuantity}, quantity, toast));
    };

    return (
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-5 sm:p-8">
                <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-semibold text-indigo-700">
                    <FaMagic aria-hidden="true" /> Smart shopping
                </span>
                <h1 className="mt-4 text-3xl font-bold text-slate-900 sm:text-4xl">AI Budget Shopping Planner</h1>
                <p className="mt-2 max-w-3xl text-slate-600">
                    Describe what you need and set a spending limit. Get suggestions from our real product catalogue,
                    with a clear breakdown of costs before you choose what to buy.
                </p>

                {isGuest && (
                    <p className="mt-4 rounded-lg border border-indigo-200 bg-white p-3 text-sm font-medium text-indigo-800">
                        {needsLogin
                            ? "Sign in as a customer to create another AI plan. Your guest cart and plan will be kept."
                            : "Try one free guest preview. No account needed. Sign in for more plans."}
                    </p>
                )}
                <form className="mt-6 space-y-4 rounded-xl bg-white p-4 shadow-sm sm:p-6" onSubmit={generate}>
                    <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
                        <div>
                            <label htmlFor="planner-needs" className="mb-2 block font-semibold text-slate-800">What do you need?</label>
                            <textarea id="planner-needs" name="needs" rows="3" maxLength={300} required
                                value={needs} onChange={e => edit(e.target.value, budget)} disabled={loading}
                                placeholder="e.g. Everyday makeup with a lipstick and mascara"
                                className="w-full resize-y rounded-lg border border-slate-300 p-3 text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50" />
                            <p className="mt-1 text-xs text-slate-500">{needs.length}/300 characters. Please don't include personal or payment information.</p>
                            <p className="mt-1 text-xs text-slate-500">Your shopping request and public product details may be sent to our AI provider.</p>
                        </div>
                        <div>
                            <label htmlFor="planner-budget" className="mb-2 block font-semibold text-slate-800">Maximum budget (USD)</label>
                            <div className="flex items-center rounded-lg border border-slate-300 focus-within:border-indigo-600 focus-within:ring-2 focus-within:ring-indigo-100">
                                <span className="px-3 text-slate-500">$</span>
                                <input id="planner-budget" name="budget" type="number" inputMode="decimal" min="0.01"
                                    max="1000000" step="0.01" required value={budget}
                                    onChange={e => edit(needs, e.target.value)} disabled={loading} placeholder="1000"
                                    className="min-w-0 flex-1 rounded-r-lg bg-transparent py-3 pr-3 text-slate-900 outline-none disabled:bg-slate-50" />
                            </div>
                            <p className="mt-2 text-xs text-slate-500">Budget covers the suggested items, before any tax or shipping.</p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {examples.map(example => (
                            <button key={example.label} type="button" disabled={loading}
                                onClick={() => edit(example.needs, example.budget)}
                                className="rounded-full border border-indigo-200 px-3 py-1 text-sm text-indigo-700 hover:bg-indigo-50 disabled:opacity-50">
                                {example.label}
                            </button>
                        ))}
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <button type="submit" formNoValidate={needsLogin} disabled={loading}
                            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700 disabled:cursor-wait disabled:bg-indigo-400 sm:w-fit">
                            <FaMagic aria-hidden="true" /> {loading ? "Building your plan…" : needsLogin ? "Sign in for another plan" : isGuest ? "Try my free plan" : result ? "Create new plan" : "Create my plan"}
                        </button>
                        {(result || needs || budget) && (
                            <button type="button" onClick={clear}
                                className="min-h-11 w-full rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-50 sm:w-fit">
                                Clear plan
                            </button>
                        )}
                    </div>
                    {loading && <p role="status" className="text-sm text-indigo-700">Checking the catalogue and building your plan…</p>}
                    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
                </form>
            </div>

            {result && (
                <section className="mt-8" aria-live="polite">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-2xl font-bold text-slate-800">Your shopping plan</h2>
                        <span className={"rounded-full px-3 py-1 text-sm font-semibold " +
                            (result.mode === "ai" ? "bg-indigo-100 text-indigo-800" : "bg-slate-100 text-slate-700")}>
                            {result.mode === "ai" ? "AI-selected" : "Catalogue matches · no AI"}
                        </span>
                    </div>
                    <p className="mt-2 break-words text-sm text-slate-600">Planned for: {plannedNeeds}</p>
                    {(needs.trim() !== plannedNeeds || Number(budget) !== Number(result.budget)) &&
                        <p className="mt-1 text-xs font-medium text-indigo-700">Your previous plan is shown until you create a new one.</p>}
                    <p className="mt-2 text-sm text-slate-600">{result.message}</p>
                    <div className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3 sm:p-5">
                        <div>
                            <p className="text-sm font-medium text-slate-500">Your budget</p>
                            <p className="mt-1 flex items-center gap-2 text-xl font-bold text-slate-800">
                                <FaWallet aria-hidden="true" className="text-indigo-600" /> {currency(result.budget)}
                            </p>
                        </div>
                        <div>
                            <p className="text-sm font-medium text-slate-500">Planned subtotal</p>
                            <p className="mt-1 text-xl font-bold text-slate-800">{currency(result.total)}</p>
                        </div>
                        <div>
                            <p className="text-sm font-medium text-slate-500">Remaining budget</p>
                            <p className="mt-1 text-xl font-bold text-emerald-700">{currency(result.remainingBudget)}</p>
                        </div>
                    </div>

                    {!result.items?.length ? (
                        <div className="mt-4 rounded-xl border border-slate-200 p-6 text-center">
                            <p className="font-semibold text-slate-700">No matching items right now</p>
                            <Link to="/products" className="mt-3 inline-block font-medium text-indigo-700 underline">Browse products</Link>
                        </div>
                    ) : (
                        <>
                            <p className="mt-5 text-xs text-slate-500">
                                This budget refers to the proposed plan, not other products already in your cart.
                                Product availability and prices can change; checkout verifies the actual amount.
                            </p>
                            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {result.items.map(item => {
                                    const inCart = cart?.some(product => product.productId === item.productId);
                                    return (
                                        <article key={item.productId} className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                                            <ProductImage src={item.image} alt={item.productName}
                                                className="aspect-[3/2] w-full bg-slate-50 object-contain" />
                                            <div className="flex flex-1 flex-col p-4">
                                                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">{item.categoryName || "Product"}</p>
                                                <h3 className="mt-1 break-words text-lg font-semibold text-slate-900">{item.productName}</h3>
                                                <p className="mb-2 mt-2 break-words text-sm text-slate-600">{item.description}</p>
                                                <p className="mb-4 rounded-lg bg-indigo-50 p-2 text-sm font-medium text-indigo-800">{item.reason}</p>
                                                <div className="mt-auto">
                                                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                                        <span className="text-sm text-slate-600">{currency(item.specialPrice)} × {item.quantity}</span>
                                                        <strong className="text-lg text-slate-900">{currency(item.lineTotal)}</strong>
                                                    </div>
                                                    <button onClick={() => addItem(item)}
                                                        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2 font-semibold text-white hover:bg-blue-700">
                                                        <FaShoppingCart aria-hidden="true" /> {inCart ? "Go to cart" : "Add to cart"}
                                                    </button>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                            <Link to="/cart" className="mt-5 inline-flex min-h-11 items-center rounded-lg border border-indigo-300 px-4 py-2 font-semibold text-indigo-700 hover:bg-indigo-50">
                                Review my cart
                            </Link>
                        </>
                    )}
                </section>
            )}
        </main>
    );
};

export default BudgetPlanner;
