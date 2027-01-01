import { createHmac, timingSafeEqual } from "node:crypto";
import {
  fetchOrderById,
  fetchOrderByPaymentIntentId,
  getSupabaseConfig,
  jsonResponse,
  updateOrderRow,
  type OrderRecord,
} from "./_lib/checkout.js";

const SIGNATURE_TOLERANCE_SECONDS = 300;

function verifyStripeSignature(
  rawBody: string,
  signatureHeader: string,
  webhookSecret: string
): boolean {
  const parts = signatureHeader.split(",").map((p) => p.trim());
  const timestampPart = parts.find((p) => p.startsWith("t="));
  const v1Signatures = parts
    .filter((p) => p.startsWith("v1="))
    .map((p) => p.slice(3));

  if (!timestampPart || v1Signatures.length === 0) {
    return false;
  }

  const timestamp = Number(timestampPart.slice(2));
  if (!Number.isFinite(timestamp)) {
    return false;
  }

  const ageSeconds = Math.abs(Math.floor(Date.now() / 1000) - timestamp);
  if (ageSeconds > SIGNATURE_TOLERANCE_SECONDS) {
    return false;
  }

  const expected = createHmac("sha256", webhookSecret)
    .update(`${timestamp}.${rawBody}`, "utf8")
    .digest("hex");
  const expectedBuf = Buffer.from(expected, "hex");

  return v1Signatures.some((sig) => {
    if (!/^[0-9a-f]+$/i.test(sig) || sig.length !== expected.length) {
      return false;
    }
    return timingSafeEqual(Buffer.from(sig, "hex"), expectedBuf);
  });
}

async function triggerReceiptEmail(orderId: string | number): Promise<boolean> {
  const { url, serviceRoleKey, anonKey } = getSupabaseConfig();
  const key = serviceRoleKey || anonKey;
  if (!url || !key) return false;

  try {
    const res = await fetch(`${url}/functions/v1/send-order-receipt`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({ orderId: String(orderId) }),
    });
    if (!res.ok) {
      console.error(`send-order-receipt failed for order ${orderId}: HTTP ${res.status}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`send-order-receipt exception for order ${orderId}:`, err);
    return false;
  }
}

async function markOrderPaid(
  order: OrderRecord,
  paymentIntentId: string,
  amountReceivedCents: number
) {
  const existingServices =
    order.services && typeof order.services === "object" ? order.services : {};
  const alreadyPaid =
    order.status === "paid" &&
    existingServices.unlockStatus === "paid" &&
    Boolean(existingServices.receiptSentAt);

  if (alreadyPaid) {
    return { alreadyProcessed: true, receiptSent: false };
  }

  const nowIso = new Date().toISOString();
  const updatedServices: Record<string, any> = {
    ...existingServices,
    unlockStatus: "paid",
    paidAt: existingServices.paidAt || nowIso,
    paidViaWebhookAt: nowIso,
  };

  await updateOrderRow(order.id, {
    status: "paid",
    total_amount: amountReceivedCents > 0 ? amountReceivedCents : order.total_amount,
    stripe_payment_intent_id: paymentIntentId,
    services: updatedServices,
  });

  let receiptSent = false;
  if (!existingServices.receiptSentAt) {
    receiptSent = await triggerReceiptEmail(order.id);
    if (receiptSent) {
      await updateOrderRow(order.id, {
        services: {
          ...updatedServices,
          receiptSentAt: new Date().toISOString(),
        },
      });
    }
  }

  return { alreadyProcessed: false, receiptSent };
}

export async function POST(request: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || "";
  if (!webhookSecret) {
    console.error("STRIPE_WEBHOOK_SECRET is not configured.");
    return jsonResponse({ error: "Webhook secret not configured." }, 500);
  }

  const signature = request.headers.get("stripe-signature") || "";
  if (!signature) {
    return jsonResponse({ error: "Missing stripe-signature header." }, 400);
  }

  const rawBody = await request.text();
  if (!verifyStripeSignature(rawBody, signature, webhookSecret)) {
    return jsonResponse({ error: "Invalid Stripe webhook signature." }, 400);
  }

  let event: any;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "Invalid JSON payload." }, 400);
  }

  try {
    if (event.type === "payment_intent.succeeded") {
      const pi = event.data?.object;
      const piId = typeof pi?.id === "string" ? pi.id : "";
      const metaOrderId =
        typeof pi?.metadata?.orderId === "string" ? pi.metadata.orderId.trim() : "";

      // Leave quote payments to the existing Supabase quote webhook.
      if (pi?.metadata?.quoteId && !metaOrderId) {
        return jsonResponse({ received: true, ignored: "quote_payment" });
      }

      let order: OrderRecord | null = null;
      if (metaOrderId) {
        order = await fetchOrderById(metaOrderId);
      }
      if (!order && piId) {
        order = await fetchOrderByPaymentIntentId(piId);
      }

      if (!order) {
        console.warn(`Order not found for PaymentIntent ${piId} (orderId=${metaOrderId})`);
        return jsonResponse({ received: true, ignored: "order_not_found" });
      }

      const amountCents =
        typeof pi?.amount_received === "number" && pi.amount_received > 0
          ? pi.amount_received
          : typeof pi?.amount === "number"
          ? pi.amount
          : 0;

      const result = await markOrderPaid(order, piId, amountCents);
      return jsonResponse({ received: true, orderId: order.id, ...result });
    }

    if (event.type === "checkout.session.completed") {
      const session = event.data?.object;
      const metaOrderId =
        typeof session?.metadata?.orderId === "string"
          ? session.metadata.orderId.trim()
          : "";

      // Leave quote checkouts to the existing Supabase quote webhook.
      if (!metaOrderId || session?.payment_status !== "paid") {
        return jsonResponse({ received: true, ignored: "non_order_checkout" });
      }

      const order = await fetchOrderById(metaOrderId);
      if (!order) {
        return jsonResponse({ received: true, ignored: "order_not_found" });
      }

      const piId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.id;
      const amountCents =
        typeof session.amount_total === "number" ? session.amount_total : 0;

      const result = await markOrderPaid(order, piId, amountCents);
      return jsonResponse({ received: true, orderId: order.id, ...result });
    }

    return jsonResponse({ received: true, ignored: event.type });
  } catch (err: any) {
    console.error("stripe-webhook handler error:", err);
    return jsonResponse(
      { error: err?.message || "Webhook processing failed." },
      500
    );
  }
}
