import { useEffect, useState } from "react";
import { FaCheckCircle } from "react-icons/fa";
import { useDispatch } from "react-redux";
import { Link, useLocation } from "react-router-dom";
import { stripePaymentConfirmation } from "../../store/actions";

const PaymentConfirmation = () => {
    const dispatch = useDispatch();
    const { search } = useLocation();
    const params = new URLSearchParams(search);
    const paymentIntent = params.get("payment_intent");
    const redirectStatus = params.get("redirect_status");
    const [result, setResult] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [retry, setRetry] = useState(0);
    useEffect(() => {
        let active = true;
        setLoading(true);
        setError("");
        setResult(null);
        if (!paymentIntent || redirectStatus !== "succeeded") {
            setError("Payment is not confirmed. Check your order history or return to checkout.");
            setLoading(false);
            return;
        }
        let address = null;
        try { address = JSON.parse(localStorage.getItem("CHECKOUT_ADDRESS") || "null"); } catch {}
        dispatch(stripePaymentConfirmation({ addressId: address?.addressId, pgPaymentId: paymentIntent, pgName: "Stripe" }))
          .then(order => { if (active) setResult(order); })
          .catch(err => {
             if (active) setError(err?.response?.data?.message || "We couldn't confirm the order yet. Retry confirmation, not payment.");
          })
          .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, [paymentIntent, redirectStatus, retry, dispatch]);
    return <div className="min-h-[70vh] flex items-center justify-center px-4">
        <div className="p-8 rounded-lg shadow-lg text-center max-w-md border border-gray-200">
          {loading ? <p role="status">Verifying your payment and order...</p> : result ? <>
              <FaCheckCircle className="text-green-600 mx-auto mb-4" size={64} />
              <h2 className="text-2xl font-bold mb-2">Order confirmed!</h2>
              <p>Order #{result.orderId} has been placed successfully.</p>
              <Link className="block text-blue-700 underline mt-5" to="/profile/orders">My Orders</Link>
          </> : <>
              <p role="alert" className="text-red-700">{error}</p>
              {paymentIntent && redirectStatus === "succeeded" && <button className="bg-blue-700 text-white rounded px-3 py-2 mt-4" onClick={() => setRetry(n => n + 1)}>Retry confirmation</button>}
              <Link className="block text-blue-700 underline mt-5" to="/profile/orders">My Orders</Link>
          </>}
        </div>
    </div>;
};
export default PaymentConfirmation;
