import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import api from "../../api/api";

const MyOrders = () => {
  const user = useSelector(state => state.auth.user);
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setError("");
    api.get("/users/orders", { params: { pageNumber: page, pageSize: 10 }, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setResult(data); })
      .catch(err => {
        if (!controller.signal.aborted) setError(err?.response?.data?.message || "Could not load your orders. Please try again.");
      });
    return () => controller.abort();
  }, [user?.id, page, retry]);
  return <section className="max-w-4xl mx-auto px-4 py-10">
    <h1 className="text-3xl font-bold text-slate-800 mb-6">My Orders</h1>
    {error ? <div role="alert" className="rounded border p-4 text-red-700">
      <p>{error}</p><button onClick={() => setRetry(n => n + 1)} className="mt-3 underline">Retry</button>
    </div> : !result ? <p role="status">Loading your orders...</p> : !result.content?.length ?
      <div className="text-center rounded border p-10">
        <p>No orders placed yet.</p><Link className="text-blue-700 underline" to="/products">Browse products</Link>
      </div> : <>
        <div className="space-y-4">
          {result.content.map(order => <article key={order.orderId} className="rounded-lg border border-slate-200 p-5">
            <div className="flex flex-wrap gap-3 items-start justify-between">
              <div><h2 className="font-bold">Order #{order.orderId}</h2><p className="text-sm text-gray-600">{order.orderDate}</p></div>
              <div className="text-right"><span className="rounded-full bg-blue-50 px-3 py-1 text-blue-800">{order.orderStatus}</span><p className="mt-2 font-semibold">{"$" + Number(order.totalAmount).toFixed(2)}</p></div>
            </div>
            <ul className="mt-4 border-t border-slate-100 pt-2 space-y-2">
              {order.orderItems?.map(item => <li key={item.orderItemId} className="flex justify-between gap-2">
                <span>{item.product?.productName || "Product"} × {item.quantity}</span>
                <span>{"$" + (Number(item.orderedProductPrice) * item.quantity).toFixed(2)}</span>
              </li>)}
            </ul>
          </article>)}
        </div>
        <div className="flex justify-between items-center mt-5">
          <button className="border rounded px-4 py-2 disabled:opacity-40" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</button>
          <span>Page {page + 1} of {result.totalPages}</span>
          <button className="border rounded px-4 py-2 disabled:opacity-40" disabled={result.lastPage} onClick={() => setPage(p => p + 1)}>Next</button>
        </div>
      </>}
  </section>;
};
export default MyOrders;
