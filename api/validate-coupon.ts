import {
  applyCouponDiscount,
  jsonResponse,
  normalizeCents,
  validateCouponCode,
} from "./_lib/checkout.js";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const code = typeof body?.code === "string" ? body.code : "";
    const subtotalCents = normalizeCents(body?.subtotalCents);

    if (!code.trim()) {
      return jsonResponse({ valid: false, error: "Please enter a promo code." }, 400);
    }

    const result = await validateCouponCode(code);
    if (!result.valid) {
      return jsonResponse(result, 200);
    }

    if (subtotalCents > 0) {
      const { discountCents, finalCents } = applyCouponDiscount(subtotalCents, result);
      return jsonResponse({
        ...result,
        subtotalCents,
        discountCents,
        finalCents,
      });
    }

    return jsonResponse(result);
  } catch (err: any) {
    console.error("validate-coupon error:", err);
    return jsonResponse(
      { valid: false, error: "Unable to validate promo code right now." },
      500
    );
  }
}
