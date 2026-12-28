import { Button, Step, StepLabel, Stepper } from '@mui/material';
import React, { useEffect, useState } from 'react'
import AddressInfo from './AddressInfo';
import { useDispatch, useSelector } from 'react-redux';
import { getUserAddresses, createUserCart } from '../../store/actions';
import toast from 'react-hot-toast';
import Skeleton from '../shared/Skeleton';
import ErrorPage from '../shared/ErrorPage';
import PaymentMethod from './PaymentMethod';
import OrderSummary from './OrderSummary';
import StripePayment from './StripePayment';
import { Link } from "react-router-dom";
import PaypalPayment from './PaypalPayment';

const Checkout = () => {
    const [activeStep, setActiveStep] = useState(0);
    const dispatch = useDispatch();
    const { isLoading, errorMessage } = useSelector((state) => state.errors);
    const { cart, totalPrice } = useSelector((state) => state.carts);
    const { address, selectedUserCheckoutAddress } = useSelector(
        (state) => state.auth
    )
    const { paymentMethod } = useSelector((state) => state.payment);

    const handleBack = () => {
        if (activeStep === 3) dispatch({ type: "CLEAR_CLIENT_SECRET" });
        dispatch({ type: "IS_SUCCESS" });
        setActiveStep((prevStep) => prevStep - 1);
    };

    const handleNext = () => {
        if(activeStep === 0 && !selectedUserCheckoutAddress) {
            toast.error("Please select checkout address before proceeding.");
            return;
        }

        if(activeStep === 1 && (!selectedUserCheckoutAddress || paymentMethod !== "Stripe")) {
            toast.error("Please select payment address before proceeding.");
            return;
        }
        
        setActiveStep((prevStep) => prevStep + 1);
    };

    const steps = [
        "Address",
        "Payment Method",
        "Order Summary",
        "Payment",
    ];
    
    useEffect(() => {
        dispatch(getUserAddresses());
    }, [dispatch]);

    useEffect(() => {
        if (activeStep === 1 && cart?.length) {
            dispatch(createUserCart(cart.map(item => ({ productId: item.productId, quantity: item.quantity }))));
        }
    }, [activeStep, dispatch]);

  if (!cart?.length) return <div className="text-center p-10"><h2 className="text-2xl font-semibold">Your cart is empty</h2><Link to="/products" className="text-blue-700 underline">Browse products</Link></div>;
  return (
    <div className='pt-14 pb-8 min-h-[calc(100vh-100px)]'>
        <Stepper activeStep={activeStep} alternativeLabel>
            {steps.map((label, index) => (
                <Step key={index}>
                    <StepLabel>{label}</StepLabel>
                </Step>
            ))}
        </Stepper>

        {isLoading ? (
            <div className='lg:w-[80%] mx-auto py-5'>
                <Skeleton />
            </div>
        ) : (
            <div className='mt-5'>
                {activeStep === 0 && <AddressInfo address={address} />}
                {activeStep === 1 && <PaymentMethod />}
                {activeStep === 2 && <OrderSummary 
                                        totalPrice={totalPrice}
                                        cart={cart}
                                        address={selectedUserCheckoutAddress}
                                        paymentMethod={paymentMethod}/>}
                {activeStep === 3 && 
                    <>
                        {paymentMethod === "Stripe" ? (
                            <StripePayment />
                        ) : (
                            <PaypalPayment />
                        )}
                    </>}
            </div>
        )}
        

        <div
            className='flex justify-between items-center px-4 mt-8 bg-white w-full py-4 border-slate-200'
            style={{ boxShadow: "0 -2px 4px rgba(100, 100, 100, 0.15)" }}>
            <Button
                variant='outlined'
                disabled={activeStep === 0}
                onClick={handleBack}>
                    Back
            </Button>

            {activeStep !== steps.length - 1 && (
                <button
                    disabled={
                        isLoading || errorMessage || (
                            (activeStep === 0 ? !selectedUserCheckoutAddress
                                : activeStep === 1 ? paymentMethod !== "Stripe"
                                : false
                            )
                        )
                    }
                    className={`bg-custom-blue font-semibold px-6 h-10 rounded-md text-white
                       ${
                        errorMessage ||
                        (activeStep === 0 && !selectedUserCheckoutAddress) ||
                        (activeStep === 1 && paymentMethod !== "Stripe")
                        ? "opacity-60"
                        : ""
                       }`}
                       onClick={handleNext}>
                    Proceed
                </button>
            )} 
        </div>
        
        {errorMessage && <ErrorPage message={errorMessage} />}
    </div>
  );
}

export default Checkout;