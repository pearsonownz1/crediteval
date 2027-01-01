import { standardTurnaroundLabel } from "../../../constants/order/serviceOptions";
import React, { useState } from "react";
import { Input } from "../../ui/input";
import { Button } from "../../ui/button";
import { Label } from "../../ui/label";
import { validateCoupon, type CouponValidationResponse } from "../../../utils/order/orderAPI";
import { OrderData, DocumentState } from "../../../types/order/index"; // Corrected import path
import { calculatePrice } from "../../../utils/order/priceCalculation";

interface ReviewStepProps {
  orderData: OrderData;
  onApplyCoupon?: (code: string | undefined, label?: string) => void;
}

export const ReviewStep: React.FC<ReviewStepProps> = ({
  orderData,
  onApplyCoupon,
}) => {
  const [couponInput, setCouponInput] = useState(
    orderData.services.couponCode || ""
  );
  const [appliedCoupon, setAppliedCoupon] =
    useState<CouponValidationResponse | null>(
      orderData.services.couponCode
        ? {
            valid: true,
            code: orderData.services.couponCode,
            label: orderData.services.couponLabel,
          }
        : null
    );
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const getServiceTypeText = () => {
    switch (orderData.services.type) {
      case "translation":
        return "Certified Translation";
      case "evaluation":
        return "Credential Evaluation";
      case "expert":
        return "Expert Opinion Letter";
      default:
        return "Not specified";
    }
  };

  const getUrgencyText = () => {
    switch (orderData.services.urgency) {
      case "standard":
        return standardTurnaroundLabel(orderData.services.type);
      case "expedited":
        return "Expedited (3-5 business days)";
      case "rush":
        return "Rush (1-2 business days)";
      default:
        return "Not specified";
    }
  };

  const calculatedPrice = calculatePrice(orderData.services); // Pass orderData.services
  const subtotalCents = Math.round(calculatedPrice * 100);
  const discountDollars = appliedCoupon?.valid
    ? appliedCoupon.percentOff
      ? Math.round(subtotalCents * (appliedCoupon.percentOff / 100)) / 100
      : appliedCoupon.amountOffCents
      ? Math.min(subtotalCents, appliedCoupon.amountOffCents) / 100
      : 0
    : 0;
  const finalPrice = Math.max(0, calculatedPrice - discountDollars);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) {
      setCouponError("Please enter a promo code.");
      return;
    }
    setCheckingCoupon(true);
    setCouponError(null);
    try {
      const res = await validateCoupon(
        code,
        subtotalCents > 0 ? subtotalCents : undefined
      );
      if (res.valid) {
        setAppliedCoupon(res);
        setCouponInput(res.code || code.toUpperCase());
        onApplyCoupon?.(res.code || code.toUpperCase(), res.label);
      } else {
        setAppliedCoupon(null);
        setCouponError(res.error || "Invalid or expired promo code.");
        onApplyCoupon?.(undefined, undefined);
      }
    } catch {
      setCouponError("Unable to validate promo code right now.");
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponError(null);
    onApplyCoupon?.(undefined, undefined);
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium">Order Summary</h3>
        <p className="text-sm text-muted-foreground">
          {orderData.services.type === "translation"
            ? "Please review your translation request before we prepare your free watermarked preview."
            : "Please review your order details before submitting your request"}
        </p>
      </div>

      <div className="space-y-4">
        <div className="bg-muted p-4 rounded-lg space-y-3">
          <div>
            <h4 className="font-medium">Customer Information</h4>
            <p className="text-sm">
              {orderData.customerInfo.firstName}{" "}
              {orderData.customerInfo.lastName}
            </p>
            <p className="text-sm">{orderData.customerInfo.email}</p>
            {orderData.customerInfo.phone && (
              <p className="text-sm">{orderData.customerInfo.phone}</p>
            )}
          </div>

          <div>
            <h4 className="font-medium">Documents</h4>
            {orderData.documents.length > 0 ? (
              <ul className="text-sm space-y-1">
                {orderData.documents.map((doc: DocumentState) => (
                  <li key={doc.id}>{doc.name}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No documents uploaded
              </p>
            )}
          </div>

          <div>
            <h4 className="font-medium">Service Details</h4>
            <p className="text-sm">Service Type: {getServiceTypeText()}</p>

            {/* Service Benefit Text */}
            {orderData.services.type === "translation" && (
              <p className="text-sm text-muted-foreground mt-1">
                You’ll receive a free watermarked certified translation preview
                first. You can unlock the final non-watermarked document after
                review.
              </p>
            )}
            {orderData.services.type === "evaluation" && (
              <p className="text-sm text-muted-foreground mt-1">
                You'll receive a report detailing the U.S. equivalency of your
                credentials.
              </p>
            )}
            {orderData.services.type === "expert" && (
              <p className="text-sm text-muted-foreground mt-1">
                You'll receive a letter analyzing your qualifications for your
                specific visa needs.
              </p>
            )}

            {/* Conditional details based on service type */}
            {orderData.services.type === "translation" && (
              <>
                <p className="text-sm">
                  Language From: {orderData.services.languageFrom}
                </p>
                <p className="text-sm">
                  Language To: {orderData.services.languageTo}
                </p>
                <p className="text-sm">
                  Pages for Translation: {orderData.services.pageCount || 1}
                </p>
                <p className="text-sm">
                  Notarization:{" "}
                  {orderData.services.notarizationRequested ? "Requested" : "Not requested"}
                </p>
              </>
            )}
            {orderData.services.type === "evaluation" && (
              <p className="text-sm">
                Evaluation Type:{" "}
                {orderData.services.evaluationType === "document"
                  ? "Document-by-Document"
                  : "Course-by-Course"}
              </p>
            )}
            {orderData.services.type === "expert" && (
              <p className="text-sm">
                Visa Type: {orderData.services.visaType || "Not specified"}
              </p>
            )}

            <p className="text-sm">
              Delivery Type: {orderData.services.deliveryType === "express" ? "Express Mail with Tracking" : orderData.services.deliveryType === "international" ? "International Delivery" : "Email Copy"}
            </p>
            <p className="text-sm">Processing Time: {getUrgencyText()}</p>
            {orderData.services.specialInstructions && (
              <div>
                <p className="text-sm font-medium mt-2">
                  Special Instructions:
                </p>
                <p className="text-sm">
                  {orderData.services.specialInstructions}
                </p>
              </div>
            )}
          </div>

          {orderData.services.deliveryType !== "email" && (
            <div>
              <h4 className="font-medium">Shipping Information</h4>
              <p className="text-sm">
                Country: {orderData.services.shippingInfo.country}
              </p>
              <p className="text-sm">
                Address: {orderData.services.shippingInfo.address}
              </p>
              {orderData.services.shippingInfo.apartment && (
                <p className="text-sm">
                  Apartment: {orderData.services.shippingInfo.apartment}
                </p>
              )}
              <p className="text-sm">
                City: {orderData.services.shippingInfo.city}
              </p>
              <p className="text-sm">
                State: {orderData.services.shippingInfo.state}
              </p>
              <p className="text-sm">
                Zip: {orderData.services.shippingInfo.zip}
              </p>
            </div>
          )}
        </div>

        <div className="border-t pt-4 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="wizard-coupon-code" className="text-sm font-medium">
              Promo Code (optional)
            </Label>
            <div className="flex gap-2">
              <Input
                id="wizard-coupon-code"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Enter promo code"
                disabled={checkingCoupon || Boolean(appliedCoupon?.valid)}
                className="uppercase"
              />
              {appliedCoupon?.valid ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleRemoveCoupon}>
                  Remove
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleApplyCoupon}
                  disabled={checkingCoupon || !couponInput.trim()}>
                  {checkingCoupon ? "Checking..." : "Apply"}
                </Button>
              )}
            </div>
            {appliedCoupon?.valid && (
              <p className="text-xs font-medium text-emerald-700">
                Promo code {appliedCoupon.code} applied
                {appliedCoupon.label ? ` (${appliedCoupon.label})` : ""}.
              </p>
            )}
            {couponError && (
              <p className="text-xs text-red-600">{couponError}</p>
            )}
          </div>

          {appliedCoupon?.valid &&
            discountDollars > 0 &&
            orderData.services.type !== "translation" && (
              <div className="flex justify-between text-sm text-emerald-700">
                <span>
                  Discount ({appliedCoupon.code}
                  {appliedCoupon.label ? ` · ${appliedCoupon.label}` : ""}):
                </span>
                <span className="font-medium">
                  -${discountDollars.toFixed(2)}
                </span>
              </div>
            )}

          <div className="flex justify-between">
            <span className="font-medium">
              {orderData.services.type === "translation"
                ? "Unlock Price After Preview:"
                : "Estimated Total:"}
            </span>
            <span className="font-bold">
              {orderData.services.type === "translation"
                ? "Quoted after preview preparation"
                : `${finalPrice.toFixed(2)}`}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {orderData.services.type === "translation"
              ? "Submit now for free. We’ll send a watermarked preview first, then offer a paid unlock for the final clean document."
              : "Final price may vary based on document complexity and additional requirements"}
          </p>
        </div>
      </div>
    </div>
  );
};
