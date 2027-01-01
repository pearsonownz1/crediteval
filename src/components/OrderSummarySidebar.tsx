import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { OrderData } from "../types/order/index"; // Import from the central types file
import { standardTurnaroundLabel } from "../constants/order/serviceOptions";
import { calculatePrice } from "../utils/order/priceCalculation"; // Import the shared utility

interface OrderSummarySidebarProps {
  orderData: OrderData;
}

// Helper function to get service text (copied from OrderWizard ReviewStep)
const getServiceTypeText = (orderData: OrderData) => {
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

// Helper function to get urgency text (copied from OrderWizard ReviewStep)
const getUrgencyText = (orderData: OrderData) => {
  switch (orderData.services.urgency) {
    case "standard":
      return standardTurnaroundLabel(orderData.services.type).replace(" business days", " days");
    case "expedited":
      return "Expedited (3-5 days)";
    case "rush":
      return "Rush (1-2 days)";
    default:
      return "Not specified";
  }
};

const OrderSummarySidebar: React.FC<OrderSummarySidebarProps> = ({
  orderData,
}) => {
  const calculatedPrice = calculatePrice(orderData.services); // Pass orderData.services
  const serviceType = getServiceTypeText(orderData);
  const urgency = getUrgencyText(orderData);
  const { type, pageCount, evaluationType, languageFrom, languageTo } =
    orderData.services;
  const isTranslation = type === "translation";

  // Determine line items based on service type
  const getLineItems = () => {
    let items = [];
    if (type === "translation") {
      items.push({
        name: "Free Watermarked Preview",
        quantity: `${pageCount || 1} page(s)`,
        price: 0,
      });
      items.push({
        name: `Languages`,
        quantity: `${languageFrom} to ${languageTo}`,
        price: null,
      });
      items.push({
        name: "Final Unlock",
        quantity: "Quoted after preview",
        price: null,
      });
    } else if (type === "evaluation") {
      const evalPrice =
        evaluationType === "document" ? 85 : evaluationType === "course" ? 150 : null;
      const evalName =
        evaluationType === "document"
          ? "Document-by-Document"
          : evaluationType === "course"
          ? "Course-by-Course"
          : "Select type";
      items.push({
        name: `Credential Evaluation (${evalName})`,
        quantity: 1,
        price: evalPrice,
      });
    } else if (type === "expert") {
      items.push({ name: "Expert Opinion Letter", quantity: 1, price: 599 });
    }

    // Add urgency surcharge if applicable
    let basePrice = items.reduce((sum, item) => sum + (item.price || 0), 0);
    let urgencyMultiplier = 1;
    if (orderData.services.urgency === "expedited") urgencyMultiplier = 1.5;
    if (orderData.services.urgency === "rush") urgencyMultiplier = 2;

    if (urgencyMultiplier > 1) {
      const surcharge = basePrice * urgencyMultiplier - basePrice;
      items.push({
        name: `Urgency (${urgency})`,
        quantity: null,
        price: surcharge,
      });
    } else {
      items.push({ name: `Processing Time`, quantity: urgency, price: null });
    }

    // Add Delivery Type as a line item
    if (
      orderData.services.deliveryType &&
      orderData.services.deliveryType !== "email"
    ) {
      const deliveryPrice =
        orderData.services.deliveryType === "express" ? 99 : 150;
      const deliveryName =
        orderData.services.deliveryType === "express"
          ? "Express Mail with Tracking"
          : "International Delivery";
      items.push({
        name: `Delivery (${deliveryName})`,
        quantity: null,
        price: deliveryPrice,
      });
    } else if (orderData.services.deliveryType === "email") {
      items.push({ name: `Delivery (Email Copy)`, quantity: null, price: 0 });
    }

    return items;
  };

  const lineItems = getLineItems();
  const subtotal = lineItems.reduce((sum, item) => sum + (item.price || 0), 0); // Subtotal is the sum of items before final multipliers if any were missed

  // Check if a service type has been selected
  if (!type) {
    return (
      <Card className="sticky top-20">
        <CardHeader>
          <CardTitle>Order Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            Select a service to see your order summary.
          </p>
        </CardContent>
      </Card>
    );
  }

  // Original return statement if a service type IS selected
  return (
    <Card className="sticky top-20">
      {" "}
      {/* Make it sticky */}
      <CardHeader>
        <CardTitle>Order Summary</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {lineItems.map((item, index) => (
          <div key={index} className="flex justify-between text-sm">
            <span>
              {item.name}
              {item.quantity &&
                typeof item.quantity === "string" &&
                !item.price && (
                  <span className="text-muted-foreground ml-1">
                    ({item.quantity})
                  </span>
                )}
              {item.quantity &&
                typeof item.quantity === "number" &&
                item.quantity > 1 && (
                  <span className="text-muted-foreground ml-1">
                    x{item.quantity}
                  </span>
                )}
            </span>
            <span>
              {item.price !== null ? `$${item.price.toFixed(2)}` : "-"}
            </span>
          </div>
        ))}

        <hr />

        <div className="flex justify-between font-semibold">
          <span>{isTranslation ? "Today's Total" : "Total"}</span>
          <span className="text-primary">
            {isTranslation ? "$0.00" : `$${calculatedPrice.toFixed(2)}`}
          </span>{" "}
          {/* Added text-primary */}
        </div>
        <p className="text-xs text-muted-foreground mt-1 text-center">
          {isTranslation
            ? "Submit for free. You’ll receive a watermarked preview before choosing whether to pay for the final clean version."
            : "Final price may vary based on document review."}
        </p>
      </CardContent>
    </Card>
  );
};

export default OrderSummarySidebar;
