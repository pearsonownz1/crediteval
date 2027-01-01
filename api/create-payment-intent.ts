import {
  applyCouponDiscount,
  calculateOrderSubtotalCents,
  fetchOrderById,
  getStripeSecretKey,
  getSupabaseConfig,
  jsonResponse,
  updateOrderRow,
  validateCouponCode,
  type CouponValidationResult,
} from "./_lib/checkout.js";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return jsonResponse({ error: "Invalid request body." }, 400);
    }

    const rawOrderId = body.orderId;
    const orderId =
      typeof rawOrderId === "number"
        ? String(rawOrderId)
        : typeof rawOrderId === "string"
        ? rawOrderId.trim()
        : "";

    if (!orderId) {
      return jsonResponse({ error: "Missing orderId." }, 400);
    }

    const currency =
      typeof body.currency === "string" && /^[a-z]{3}$/i.test(body.currency)
        ? body.currency.toLowerCase()
        : "usd";

    const deliveryType =
      typeof body.deliveryType === "string" &&
      ["email", "express", "international"].includes(body.deliveryType)
        ? body.deliveryType
        : undefined;

    const notarizationRequested =
      typeof body.notarizationRequested === "boolean"
        ? body.notarizationRequested
        : undefined;

    // Always read the authoritative order row from Supabase (never trust client amount).
    const order = await fetchOrderById(orderId);
    if (!order) {
      return jsonResponse({ error: "Order not found." }, 404);
    }

    if (order.status === "paid" || order.services?.unlockStatus === "paid") {
      return jsonResponse({ error: "This order has already been paid." }, 409);
    }

    const subtotalCents = calculateOrderSubtotalCents(order, {
      deliveryType,
      notarizationRequested,
    });

    if (subtotalCents < 50) {
      return jsonResponse(
        { error: "Unable to compute a valid price for this order." },
        400
      );
    }

    // Validate coupon code if provided (or already saved on the order row).
    const requestedCode =
      typeof body.couponCode === "string" && body.couponCode.trim()
        ? body.couponCode.trim()
        : typeof order.services?.couponCode === "string" && order.services.couponCode.trim()
        ? order.services.couponCode.trim()
        : "";

    let appliedCoupon: CouponValidationResult | null = null;
    if (requestedCode) {
      const validation = await validateCouponCode(requestedCode);
      if (!validation.valid) {
        return jsonResponse(
          { error: validation.error || "Invalid or expired promo code." },
          400
        );
      }
      appliedCoupon = validation;
    }

    const { discountCents, finalCents } = applyCouponDiscount(
      subtotalCents,
      appliedCoupon
    );

    const existingServices =
      order.services && typeof order.services === "object" ? order.services : {};
    const mergedServices: Record<string, any> = {
      ...existingServices,
      ...(deliveryType ? { deliveryType } : {}),
      ...(typeof notarizationRequested === "boolean"
        ? { notarizationRequested }
        : {}),
      subtotalCents,
      discountCents,
      ...(appliedCoupon?.code
        ? {
            couponCode: appliedCoupon.code,
            couponLabel: appliedCoupon.label,
            ...(appliedCoupon.promotionCodeId
              ? { stripePromotionCodeId: appliedCoupon.promotionCodeId }
              : {}),
          }
        : {}),
    };

    const stripeKey = getStripeSecretKey();
    if (stripeKey) {
      // Direct Stripe PaymentIntent creation with server-computed amount.
      const params = new URLSearchParams({
        amount: String(finalCents),
        currency,
        "automatic_payment_methods[enabled]": "true",
        "metadata[orderId]": String(order.id),
        "metadata[subtotalCents]": String(subtotalCents),
        "metadata[discountCents]": String(discountCents),
      });
      if (appliedCoupon?.code) {
        params.set("metadata[couponCode]", appliedCoupon.code);
      }
      if (appliedCoupon?.promotionCodeId) {
        params.set("metadata[promotionCodeId]", appliedCoupon.promotionCodeId);
      }
      if (order.email) {
        params.set("receipt_email", order.email);
      }

      const stripeRes = await fetch("https://api.stripe.com/v1/payment_intents", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: params.toString(),
      });

      const pi = (await stripeRes.json()) as any;
      if (!stripeRes.ok || !pi?.client_secret) {
        console.error("Stripe PaymentIntent creation failed:", pi?.error?.message);
        return jsonResponse(
          { error: pi?.error?.message || "Failed to initialize payment." },
          502
        );
      }

      await updateOrderRow(order.id, {
        total_amount: finalCents,
        stripe_payment_intent_id: pi.id,
        status: "pending_payment",
        services: mergedServices,
      });

      return jsonResponse({
        clientSecret: pi.client_secret,
        paymentIntentId: pi.id,
        amount: finalCents,
        subtotalCents,
        discountCents,
        couponCode: appliedCoupon?.code || null,
      });
    }

    // Safe bridge while STRIPE_SECRET_KEY is not yet set in Vercel env:
    // invoke the existing Supabase edge function server-to-server with the
    // authoritative server-computed finalCents (never the client's amount).
    const { url: supaUrl, anonKey } = getSupabaseConfig();
    if (!supaUrl || !anonKey) {
      return jsonResponse({ error: "Payment service is not configured." }, 500);
    }

    // Persist server-validated services/discount before creating the intent.
    await updateOrderRow(order.id, {
      total_amount: finalCents,
      services: mergedServices,
    });

    const bridgeRes = await fetch(
      `${supaUrl}/functions/v1/create-payment-intent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: anonKey,
        },
        body: JSON.stringify({
          amount: finalCents,
          orderId: String(order.id),
          services: mergedServices,
          currency,
          isQuote: false,
        }),
      }
    );

    const bridgeData = (await bridgeRes.json().catch(() => ({}))) as any;
    if (!bridgeRes.ok || !bridgeData?.clientSecret) {
      return jsonResponse(
        { error: bridgeData?.error || "Failed to initialize payment." },
        502
      );
    }

    return jsonResponse({
      clientSecret: bridgeData.clientSecret,
      amount: finalCents,
      subtotalCents,
      discountCents,
      couponCode: appliedCoupon?.code || null,
    });
  } catch (err: any) {
    console.error("create-payment-intent error:", err);
    return jsonResponse(
      { error: err?.message || "Failed to create payment intent." },
      500
    );
  }
}
