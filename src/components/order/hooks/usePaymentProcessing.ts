import { useState } from "react";
import { useStripe, useElements, CardElement } from "@stripe/react-stripe-js";
import { useNavigate } from "react-router-dom";
import { OrderData } from "../../../types/order/index"; // Corrected import path
import { calculatePrice } from "../../../utils/order/priceCalculation";
import {
  updateOrderWithServices,
  callPaymentIntent,
  sendReceiptEmail,
} from "../../../utils/order/orderAPI";
import { trackPurchase } from "../../../utils/analytics"; // Import GA4 tracking function

export const usePaymentProcessing = () => {
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stripe = useStripe();
  const elements = useElements();
  const navigate = useNavigate();

  const processPayment = async (
    orderData: OrderData,
    orderId: string,
    orderEditToken: string,
    onComplete: (data: any) => void
  ) => {
    if (!stripe || !elements) {
      setError("Stripe is not ready. Please wait a moment and try again.");
      return false;
    }

    setPaymentProcessing(true);
    setError(null);

    const cardElement = elements.getElement(CardElement);
    if (!cardElement) {
      setError("Card details not found. Please try again.");
      setPaymentProcessing(false);
      return false;
    }

    try {
      // Update order with final details
      await updateOrderWithServices(
        orderId,
        orderData.services,
        orderEditToken,
        "pending_payment"
      );

      // Create payment intent (amount is computed server-side from the order row)
      const {
        clientSecret,
        amount: serverAmount,
        error: backendError,
      } = await callPaymentIntent(orderId, {
        couponCode: orderData.services?.couponCode,
        deliveryType: orderData.services?.deliveryType,
        notarizationRequested: orderData.services?.notarizationRequested,
      });
      const calculatedAmount =
        typeof serverAmount === "number" && serverAmount > 0
          ? serverAmount
          : Math.round(calculatePrice(orderData.services) * 100);

      if (backendError || !clientSecret) {
        throw new Error(
          backendError || "Failed to get payment secret from backend."
        );
      }

      // Confirm payment
      const { error: stripeError, paymentIntent } =
        await stripe.confirmCardPayment(clientSecret, {
          payment_method: {
            card: cardElement,
            billing_details: {
              name: `${orderData.customerInfo.firstName} ${orderData.customerInfo.lastName}`,
              email: orderData.customerInfo.email,
            },
          },
        });

      if (stripeError) {
        setError(stripeError.message || "Payment failed. Please try again.");
        setPaymentProcessing(false);
        return false;
      }

      if (paymentIntent?.status === "succeeded") {
        const calculatedPrice = calculatedAmount / 100; // Convert cents back to dollars
        trackPurchase(orderData, orderId, calculatedPrice, paymentIntent.id); // Track successful purchase

        // Send receipt email asynchronously
        sendReceiptEmail(orderId);

        setPaymentProcessing(false);
        onComplete({
          ...orderData,
          orderId,
          paymentIntentId: paymentIntent.id,
        });

        navigate(`/order-success?orderId=${orderId}`);
        return true;
      } else {
        setError("Payment processing. Please wait or contact support.");
        setPaymentProcessing(false);
        return false;
      }
    } catch (err: any) {
      console.error("Payment processing error:", err);
      setError(err.message || "An unexpected error occurred during payment.");
      setPaymentProcessing(false);
      return false;
    }
  };

  return {
    paymentProcessing,
    error,
    setError,
    processPayment,
    isStripeReady: !!(stripe && elements),
  };
};
