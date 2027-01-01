// Shared server-side pricing, Supabase admin, and Stripe promo helpers for CreditEval checkout API routes.

export const NOTARIZATION_FEE_CENTS = 2500;
export const EXPRESS_MAIL_FEE_CENTS = 1500;
export const INTERNATIONAL_MAIL_FEE_CENTS = 4500;

export const WIZARD_EXPRESS_DELIVERY_CENTS = 9900;
export const WIZARD_INTERNATIONAL_DELIVERY_CENTS = 15000;

export interface OrderRecord {
  id: string | number;
  email?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  status?: string | null;
  total_amount?: number | string | null;
  stripe_payment_intent_id?: string | null;
  services?: Record<string, any> | null;
}

export interface CouponValidationResult {
  valid: boolean;
  code?: string;
  promotionCodeId?: string;
  couponId?: string;
  percentOff?: number;
  amountOffCents?: number;
  label?: string;
  source?: "stripe" | "fallback";
  error?: string;
}

const FALLBACK_PROMOS: Record<string, { percentOff: number; label: string }> = {
  SAVE10: { percentOff: 10, label: "10% off" },
  SAVE15: { percentOff: 15, label: "15% off" },
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export function getSupabaseConfig() {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ""
  ).replace(/\/$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const anonKey =
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";
  const ordersTable = process.env.VITE_SUPABASE_ORDERS_TABLE || "orders";
  return { url, serviceRoleKey, anonKey, ordersTable };
}

export function getStripeSecretKey(): string {
  if (process.env.APP_DEVELOPMENT === "development" && process.env.STRIPE_TEST_SECRET_KEY) {
    return process.env.STRIPE_TEST_SECRET_KEY;
  }
  return process.env.STRIPE_SECRET_KEY || "";
}

export function normalizeCents(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.round(value);
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return Math.round(parsed);
  }
  return 0;
}

/**
 * Authoritative server-side price calculation from the database order row.
 * Never trusts any client-supplied amount.
 */
export function calculateOrderSubtotalCents(
  order: OrderRecord,
  options?: {
    deliveryType?: string;
    notarizationRequested?: boolean;
  }
): number {
  const services = (order.services && typeof order.services === "object"
    ? order.services
    : {}) as Record<string, any>;

  // Case 1: Order Review unlock payment (quotedUnlockAmount set by staff/ops on the order row)
  const quotedUnlockCents = normalizeCents(services.quotedUnlockAmount);
  if (quotedUnlockCents > 0) {
    const deliveryType =
      typeof options?.deliveryType === "string"
        ? options.deliveryType
        : services.deliveryType || "email";
    const notarizationRequested =
      typeof options?.notarizationRequested === "boolean"
        ? options.notarizationRequested
        : Boolean(services.notarizationRequested);

    let mailingFee = 0;
    if (deliveryType === "express") {
      mailingFee = normalizeCents(services.expressMailFee) || EXPRESS_MAIL_FEE_CENTS;
    } else if (deliveryType === "international") {
      mailingFee = normalizeCents(services.internationalMailFee) || INTERNATIONAL_MAIL_FEE_CENTS;
    }

    const notarizationFee = notarizationRequested
      ? normalizeCents(services.notarizationFee) || NOTARIZATION_FEE_CENTS
      : 0;

    return quotedUnlockCents + mailingFee + notarizationFee;
  }

  // Case 2: Standard wizard order calculated from services on the order row
  const type = services.type;
  let totalDollars = 0;

  if (type === "translation") {
    const pages = Math.max(1, Number(services.pageCount) || 1);
    totalDollars += pages * 24.99;
  } else if (type === "evaluation") {
    if (services.evaluationType === "document") {
      totalDollars += 85;
    } else if (services.evaluationType === "course") {
      totalDollars += 150;
    }
  } else if (type === "expert") {
    totalDollars += 599;
  }

  if (totalDollars > 0) {
    const urgency = services.urgency || "standard";
    if (urgency === "expedited") {
      totalDollars *= 1.5;
    } else if (urgency === "rush") {
      totalDollars *= 2;
    }

    const deliveryType =
      typeof options?.deliveryType === "string"
        ? options.deliveryType
        : services.deliveryType || "email";

    let cents = Math.round(totalDollars * 100);
    if (deliveryType === "express") {
      cents += WIZARD_EXPRESS_DELIVERY_CENTS;
    } else if (deliveryType === "international") {
      cents += WIZARD_INTERNATIONAL_DELIVERY_CENTS;
    }
    return cents;
  }

  // Case 3: Pre-quoted order where total_amount was set in DB without services.type
  const existingTotal = normalizeCents(order.total_amount);
  if (existingTotal >= 50) {
    return existingTotal;
  }

  return 0;
}

export async function validateCouponCode(rawCode: string): Promise<CouponValidationResult> {
  const code = (rawCode || "").trim().toUpperCase();
  if (!code) {
    return { valid: false, error: "Please enter a promo code." };
  }
  if (!/^[A-Z0-9_-]{2,40}$/.test(code)) {
    return { valid: false, error: "Invalid promo code format." };
  }

  const stripeKey = getStripeSecretKey();
  if (stripeKey) {
    const params = new URLSearchParams({
      code,
      active: "true",
      limit: "1",
    });
    params.append("expand[]", "data.coupon");

    const res = await fetch(`https://api.stripe.com/v1/promotion_codes?${params.toString()}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${stripeKey}`,
      },
    });

    if (!res.ok) {
      return { valid: false, error: "Unable to validate promo code right now." };
    }

    const data = (await res.json()) as { data?: any[] };
    const promo = data.data?.[0];
    if (!promo || !promo.active || !promo.coupon || !promo.coupon.valid) {
      return { valid: false, error: "Invalid or expired promo code." };
    }
    if (promo.expires_at && promo.expires_at * 1000 < Date.now()) {
      return { valid: false, error: "This promo code has expired." };
    }
    if (
      typeof promo.max_redemptions === "number" &&
      typeof promo.times_redeemed === "number" &&
      promo.times_redeemed >= promo.max_redemptions
    ) {
      return { valid: false, error: "This promo code has reached its redemption limit." };
    }

    const percentOff =
      typeof promo.coupon.percent_off === "number" ? promo.coupon.percent_off : undefined;
    const amountOffCents =
      typeof promo.coupon.amount_off === "number" ? promo.coupon.amount_off : undefined;
    const label = percentOff
      ? `${percentOff}% off`
      : amountOffCents
      ? `$${(amountOffCents / 100).toFixed(2)} off`
      : "Discount applied";

    return {
      valid: true,
      code: promo.code || code,
      promotionCodeId: promo.id,
      couponId: promo.coupon.id,
      percentOff,
      amountOffCents,
      label,
      source: "stripe",
    };
  }

  // Fallback when STRIPE_SECRET_KEY is not yet configured in Vercel env:
  // honor the active CreditEval ops autopilot codes so customer discount links still work.
  const fallback = FALLBACK_PROMOS[code];
  if (fallback) {
    return {
      valid: true,
      code,
      percentOff: fallback.percentOff,
      label: fallback.label,
      source: "fallback",
    };
  }

  return { valid: false, error: "Invalid or expired promo code." };
}

export function applyCouponDiscount(
  subtotalCents: number,
  coupon: CouponValidationResult | null
): { discountCents: number; finalCents: number } {
  if (!coupon || !coupon.valid || subtotalCents <= 0) {
    return { discountCents: 0, finalCents: subtotalCents };
  }

  let discountCents = 0;
  if (typeof coupon.percentOff === "number" && coupon.percentOff > 0) {
    discountCents = Math.round((subtotalCents * coupon.percentOff) / 100);
  } else if (typeof coupon.amountOffCents === "number" && coupon.amountOffCents > 0) {
    discountCents = Math.min(subtotalCents, Math.round(coupon.amountOffCents));
  }

  // Stripe requires at least 50 cents for USD PaymentIntents
  const finalCents = Math.max(50, subtotalCents - discountCents);
  const effectiveDiscount = Math.max(0, subtotalCents - finalCents);
  return { discountCents: effectiveDiscount, finalCents };
}

export async function fetchOrderById(orderId: string): Promise<OrderRecord | null> {
  const { url, serviceRoleKey, ordersTable } = getSupabaseConfig();
  if (!url || !serviceRoleKey) {
    throw new Error("Supabase server configuration is missing.");
  }

  const res = await fetch(
    `${url}/rest/v1/${ordersTable}?id=eq.${encodeURIComponent(orderId)}&select=*&limit=1`,
    {
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
    }
  );

  if (!res.ok) {
    throw new Error(`Failed to fetch order (HTTP ${res.status})`);
  }

  const rows = (await res.json()) as OrderRecord[];
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}

export async function fetchOrderByPaymentIntentId(
  paymentIntentId: string
): Promise<OrderRecord | null> {
  const { url, serviceRoleKey, ordersTable } = getSupabaseConfig();
  if (!url || !serviceRoleKey) {
    throw new Error("Supabase server configuration is missing.");
  }

  const res = await fetch(
    `${url}/rest/v1/${ordersTable}?stripe_payment_intent_id=eq.${encodeURIComponent(
      paymentIntentId
    )}&select=*&limit=1`,
    {
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
    }
  );

  if (!res.ok) {
    throw new Error(`Failed to look up order by payment intent (HTTP ${res.status})`);
  }

  const rows = (await res.json()) as OrderRecord[];
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}

export async function updateOrderRow(
  orderId: string | number,
  fields: Record<string, unknown>
): Promise<OrderRecord | null> {
  const { url, serviceRoleKey, ordersTable } = getSupabaseConfig();
  if (!url || !serviceRoleKey) {
    throw new Error("Supabase server configuration is missing.");
  }

  const res = await fetch(
    `${url}/rest/v1/${ordersTable}?id=eq.${encodeURIComponent(String(orderId))}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        Prefer: "return=representation",
      },
      body: JSON.stringify(fields),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Failed to update order (HTTP ${res.status}): ${errText.slice(0, 200)}`);
  }

  const rows = (await res.json()) as OrderRecord[];
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}
