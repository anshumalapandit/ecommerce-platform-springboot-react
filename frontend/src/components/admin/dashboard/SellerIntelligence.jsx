import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { FaChartLine, FaBoxOpen, FaExclamationTriangle, FaShoppingBag, FaLightbulb } from "react-icons/fa";
import api from "../../../api/api";

const money = (amount) => new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD",
}).format(amount ?? 0);
const number = (value) => new Intl.NumberFormat("en-US").format(value ?? 0);
const shortDate = (iso) => {
  const [, month, day] = iso.split("-");
  return `${month}/${day}`;
};

function Metric({ label, value, Icon }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm min-w-0">
    <div className="flex items-center gap-2 text-sm text-slate-600"><Icon aria-hidden="true" />{label}</div>
    <p className="mt-2 break-words text-2xl font-bold text-slate-900">{value}</p>
  </div>;
}

function RevenueTrend({ trend }) {
  if (!trend.some((day) => Number(day.revenue) > 0)) {
    return <p className="py-12 text-center text-slate-500">No paid sales to chart in this period.</p>;
  }
  const maximum = Math.max(...trend.map(day => Number(day.revenue)));
  // Group days into at most 15 adjacent buckets to keep the chart readable on mobile.
  const step = Math.ceil(trend.length / 15);
  const buckets = [];
  for (let i = 0; i < trend.length; i += step) {
    const slice = trend.slice(i, i + step);
    buckets.push({
      label: step === 1 ? shortDate(slice[0].date) : `${shortDate(slice[0].date)}–${shortDate(slice[slice.length - 1].date)}`,
      total: slice.reduce((sum, day) => sum + Number(day.revenue), 0),
    });
  }
  const max = Math.max(maximum, ...buckets.map(bucket => bucket.total));
  return <div>
    <div className="flex justify-between text-xs text-slate-500 mb-2"><span>Revenue (USD)</span><span>{money(max)}</span></div>
    <div className="flex gap-1 sm:gap-2 h-44 items-end border-b border-slate-300" role="img" aria-label="Bar chart of paid revenue">
      {buckets.map((bucket) => <div
        key={bucket.label}
        title={`${bucket.label}: ${money(bucket.total)}`}
        className="flex-1 h-full flex items-end min-w-0">
        <div className="rounded-t w-full bg-blue-600" style={{ height: `${bucket.total / max * 100}%` }} />
      </div>)}
    </div>
    <div className="mt-2 flex justify-between text-xs text-slate-500"><span>{buckets[0].label}</span><span>{buckets.at(-1).label}</span></div>
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer font-medium text-blue-700">View chart values</summary>
      <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1">
        {buckets.map(bucket => <li key={bucket.label} className="flex justify-between border-b py-1"><span>{bucket.label}</span><span>{money(bucket.total)}</span></li>)}
      </ul>
    </details>
  </div>;
}

export default function SellerIntelligence() {
  const userId = useSelector(state => state.auth.user?.id);
  return <SellerIntelligenceDashboard key={userId} />;
}

function SellerIntelligenceDashboard() {
  const [days, setDays] = useState(30);
  const [retry, setRetry] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setData(null);
    setError("");
    api.get("/seller/intelligence", { params: { days }, signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setData(data); })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(err.response?.status === 403 ? "This dashboard is available only to sellers." : "We couldn't load your insights. Please try again.");
        }
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [days, retry]);

  return <section className="space-y-5 min-w-0 max-w-7xl mx-auto">
    <header className="flex flex-wrap justify-between items-start gap-4">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Seller Intelligence</h1>
        <p className="mt-1 text-slate-600 text-sm">Understand your own sales, inventory and next steps.</p>
      </div>
      <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
        Period
        <select value={days} onChange={e => setDays(Number(e.target.value))}
          className="border rounded-md bg-white border-slate-300 px-3 py-2">
          {[7,30,90].map(d => <option key={d} value={d}>Last {d} days</option>)}
        </select>
      </label>
    </header>
    {loading && <p role="status" className="rounded-lg bg-slate-50 p-6 text-center text-slate-600">Loading seller insights…</p>}
    {error && <div role="alert" className="rounded-lg bg-red-50 p-4 text-red-800"><p>{error}</p>
      <button className="mt-3 rounded-md border border-red-300 px-3 py-2 font-semibold" onClick={() => setRetry(n => n + 1)}>Retry</button>
    </div>}
    {!loading && data && <>
      <p className="text-xs text-slate-600">{data.from} to {data.through}, inclusive. Revenue is the sum of your own order items with successful payment, excluding cancelled orders. Gross sales (USD), before fees. Inventory reflects current stock.</p>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <Metric label="Gross sales" value={money(data.revenue)} Icon={FaChartLine} />
        <Metric label="Paid orders" value={number(data.orders)} Icon={FaShoppingBag} />
        <Metric label="Units sold" value={number(data.itemsSold)} Icon={FaBoxOpen} />
        <Metric label="Low stock" value={number(data.lowStockCount)} Icon={FaExclamationTriangle} />
      </div>
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <h2 className="font-bold text-lg mb-3 text-slate-900">Revenue trend</h2>
        <RevenueTrend trend={data.revenueTrend}/>
      </section>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 min-w-0">
          <h2 className="font-bold text-lg mb-3 text-slate-900">Top products <span className="text-sm font-normal text-slate-500">(by units)</span></h2>
          {data.bestSellers.length === 0 ? <p className="text-slate-500">No paid product sales in this period.</p> :
            <ol className="divide-y divide-slate-100 space-y-2">
              {data.bestSellers.map(product => <li key={product.productId} className="flex justify-between gap-3 py-2">
                <div className="min-w-0"><p className="font-semibold break-words">{product.productName}</p><p className="text-sm text-slate-500">{number(product.units)} units sold</p></div>
                <span className="shrink-0 font-semibold text-slate-800">{money(product.revenue)}</span>
              </li>)}
            </ol>}
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 min-w-0">
          <h2 className="font-bold text-lg mb-3 text-slate-900">Inventory alerts</h2>
          <p className="text-sm text-slate-500 mb-3">{number(data.productCount)} catalog products · Threshold: {data.lowStockThreshold} units</p>
          {data.lowStockProducts.length === 0 ? <p className="text-slate-500">No low-stock products.</p> :
            <ul className="divide-y divide-slate-100 space-y-2">
              {data.lowStockProducts.map(product => <li key={product.productId} className="flex justify-between gap-3 py-2">
                <span className="font-medium break-words min-w-0">{product.productName}</span>
                <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${product.quantity === 0 ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>{product.quantity === 0 ? "Out of stock" : `${product.quantity} left`}</span>
              </li>)}
            </ul>}
          {data.lowStockCount > data.lowStockProducts.length && <p className="mt-3 text-sm text-slate-500">Showing the 10 lowest-stock products.</p>}
          <Link className="inline-block mt-4 font-semibold text-blue-700 hover:underline" to="/seller/products">Manage products →</Link>
        </section>
      </div>
      <section className="rounded-xl border border-blue-200 bg-blue-50 p-4 sm:p-6">
        <h2 className="font-bold text-lg text-blue-900 flex gap-2 items-center"><FaLightbulb aria-hidden="true" />Actionable insights</h2>
        <p className="text-xs text-slate-600 mt-1">Rule-based recommendations from your catalog and sales.</p>
        <ul className="mt-3 space-y-3">
          {data.insights.map(insight => <li key={insight.title}><p className="font-semibold text-slate-800">{insight.title}</p><p className="text-sm text-slate-600">{insight.message}</p></li>)}
        </ul>
      </section>
    </>}
  </section>;
}
