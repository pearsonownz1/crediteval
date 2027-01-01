import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../ui/card";
import { useOrderContext } from "../../contexts/OrderContext";
import EvalynAssistant from "../EvalynAssistant";
import OrderSummarySidebar from "../OrderSummarySidebar";

// Hooks
import { useOrderData, initialOrderData } from "./hooks/useOrderData";
import { useOrderValidation } from "./hooks/useOrderValidation";
import { useAbandonedCartTracking } from "./hooks/useAbandonedCartTracking";

// UI Components
import { ProgressIndicator } from "./ui/ProgressIndicator";
import { StepNavigation } from "./ui/StepNavigation";
import { SocialProofSection } from "./ui/SocialProofSection";

// Step Components
import { CustomerInfoStep } from "./steps/CustomerInfoStep";
import { ServiceAndDocumentStep } from "./steps/ServiceAndDocumentStep";
import { DeliveryDetailsStep } from "./steps/DeliveryDetailsStep";
import { ReviewStep } from "./steps/ReviewStep";

// Utils and Constants
import {
  createOrder,
  getOrder,
  updateOrderWithServices,
} from "../../utils/order/orderAPI";
import {
  trackCheckoutStarted,
} from "../../utils/analytics";
import { calculatePrice } from "../../utils/order/priceCalculation";
import { getStepTitles } from "../../constants/order/steps";
import { OrderWizardProps, ServiceInfo } from "../../types/order/index";
import { supabase } from "../../lib/supabaseClient";
import { ordersTable } from "../../lib/ordersTable";

const WIZARD_SESSION_KEY = "crediteval.orderWizard.v1";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const clearWizardSession = () => {
  try {
    sessionStorage.removeItem(WIZARD_SESSION_KEY);
  } catch {
    // ignore
  }
};

const OrderWizard: React.FC<OrderWizardProps> = ({
  onComplete = () => {},
  initialStep = 0,
}) => {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(initialStep);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { orderId, setOrderId, orderEditToken, setOrderEditToken } =
    useOrderContext();
  const { orderData, setOrderData, updateOrderData, updateDocuments } =
    useOrderData();
  const orderDataRef = useRef(orderData); // Create a ref for orderData
  useEffect(() => {
    orderDataRef.current = orderData; // Keep the ref updated
  }, [orderData]);
  const [error, setError] = useState<string | null>(null);
  const isTranslationFlow = orderData.services.type === "translation";
  const stepTitles = getStepTitles(orderData.services.type);
  const totalSteps = stepTitles.length;
  const { validateCustomerInfo } = useOrderValidation();

  // Initialize abandoned cart tracking
  const { markAsActive, stopTracking } = useAbandonedCartTracking(
    {
      customerInfo: orderData.customerInfo,
      services: orderData.services,
      currentStep,
      orderId: orderId, // Pass orderId here
    },
    {
      delay: 3600000, // 1 hour (3,600,000 ms)
      enabled: true,
    }
  );

  // Check for pre-filled data from URL parameters (for resume functionality)
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    let orderIdParam = urlParams.get("orderId");
    if (!orderIdParam) {
      // Refresh recovery: resume the order this tab already started.
      try {
        const saved = JSON.parse(sessionStorage.getItem(WIZARD_SESSION_KEY) || "null");
        if (saved && saved.orderId) {
          orderIdParam = String(saved.orderId);
          if (saved.orderData) {
            const docs = Array.isArray(saved.orderData.documents)
              ? saved.orderData.documents.map((d: any) => ({ ...d, file: new File([], "") }))
              : [];
            setOrderData({ ...saved.orderData, documents: docs });
          }
          if (typeof saved.step === "number" && saved.step >= 0) {
            setCurrentStep(saved.step);
          }
        }
      } catch {
        // Ignore unreadable saved state.
      }
    }

    const loadOrderData = async () => {
      if (orderIdParam) {
        try {
          const fetchedOrder = await getOrder(orderIdParam);
          if (fetchedOrder) {
            const fetchedOrderEditToken =
              fetchedOrder.services?._meta?.editToken || null;
            // Map fetched data to OrderData structure
            const resumedOrderData = {
              customerInfo: {
                email: fetchedOrder.email || "",
                firstName: fetchedOrder.first_name || "",
                lastName: fetchedOrder.last_name || "",
                phone: fetchedOrder.phone || "",
                company: fetchedOrder.company || "",
              },
              documents:
                fetchedOrder.document_paths?.map((path: string) => ({
                  id: path,
                  name: path.split("/").pop() || path,
                  path,
                  size: 0, // Dummy value
                  type: "", // Dummy value
                  file: new File([], ""), // Dummy value
                  status: "success", // Assume success for fetched documents
                })) || [],
              services: {
                type: fetchedOrder.services?.type || undefined,
                languageFrom: fetchedOrder.services?.languageFrom || undefined, // Add languageFrom
                languageTo: fetchedOrder.services?.languageTo || undefined, // Add languageTo
                pageCount: fetchedOrder.services?.pageCount || 1,
                urgency: fetchedOrder.services?.urgency || "standard",
                deliveryType: fetchedOrder.services?.deliveryType || "email",
                evaluationType:
                  fetchedOrder.services?.evaluationType || undefined,
                visaType: fetchedOrder.services?.visaType || undefined,
                specialInstructions:
                  fetchedOrder.services?.specialInstructions || undefined, // Add this line
                shippingInfo: {
                  country: fetchedOrder.services?.shippingInfo?.country || "",
                  address: fetchedOrder.services?.shippingInfo?.address || "",
                  apartment:
                    fetchedOrder.services?.shippingInfo?.apartment || "",
                  city: fetchedOrder.services?.shippingInfo?.city || "",
                  state: fetchedOrder.services?.shippingInfo?.state || "",
                  zip: fetchedOrder.services?.shippingInfo?.zip || "",
                },
              },
              payment: {
                method: fetchedOrder.payment?.method || "credit-card",
              },
            };
            setOrderData(resumedOrderData); // Use setOrderData from useOrderData hook
            setOrderId(orderIdParam); // Set orderId in context
            if (fetchedOrderEditToken) {
              setOrderEditToken(fetchedOrderEditToken);
            }

            // Set initial step from URL params or fetched order status
            const resumedStepTitles = getStepTitles(resumedOrderData.services.type);
            const stepParam = urlParams.get("step");
            if (stepParam) {
              const step = parseInt(stepParam, 10);
              if (!isNaN(step) && step >= 0 && step < resumedStepTitles.length) {
                setCurrentStep(step);
              }
            } else if (fetchedOrder.status === "pending_payment") {
              setCurrentStep(resumedStepTitles.length - 1);
            } else if (fetchedOrder.status === "in_progress") {
              setCurrentStep(1); // Example: start from service selection if in progress
            } else {
              try {
                const saved = JSON.parse(sessionStorage.getItem(WIZARD_SESSION_KEY) || "null");
                if (
                  saved && String(saved.orderId) === String(orderIdParam) &&
                  typeof saved.step === "number" && saved.step >= 0 &&
                  saved.step < resumedStepTitles.length
                ) {
                  setCurrentStep(saved.step);
                }
              } catch {
                // ignore
              }
            }
          } else {
            setOrderId(null); // Explicitly clear orderId to force new order creation
            setOrderData(initialOrderData); // Reset order data to initial state for a new order
          }
        } catch (err) {
          console.error("OrderWizard: Error loading order data:", err);
          // Optionally, redirect to a new order page or show an error message
        }
      } else {
        // If no orderId in URL, proceed with existing pre-fill logic for new orders
        const firstName = urlParams.get("firstName");
        const lastName = urlParams.get("lastName");
        const email = urlParams.get("email");
        const phone = urlParams.get("phone");
        const company = urlParams.get("company");

        if (firstName || lastName || email || phone || company) {
          const prefilledCustomerInfo = {
            ...orderDataRef.current.customerInfo, // Use ref here
            ...(firstName && { firstName }),
            ...(lastName && { lastName }),
            ...(email && { email }),
            ...(phone && { phone }),
            ...(company && { company }),
          };
          updateOrderData("customerInfo", prefilledCustomerInfo);
        }

        const serviceParam = urlParams.get("service");
        const urgencyParam = urlParams.get("urgency");
        const deliveryParam = urlParams.get("delivery");
        const evaluationTypeParam = urlParams.get("evaluationType");
        const languageFromParam = urlParams.get("languageFrom");
        const languageToParam = urlParams.get("languageTo");
        const pageCountParam = urlParams.get("pageCount");
        const specialInstructionsParam = urlParams.get("specialInstructions"); // Add this line

        let resolvedServiceType = orderDataRef.current.services.type;

        if (
          serviceParam ||
          urgencyParam ||
          deliveryParam ||
          evaluationTypeParam ||
          languageFromParam ||
          languageToParam ||
          pageCountParam ||
          specialInstructionsParam // Add this line
        ) {
          const prefilledServices: Partial<ServiceInfo> = {
            ...orderDataRef.current.services,
          };

          if (serviceParam) {
            prefilledServices.type = serviceParam as ServiceInfo["type"];
          } else if (evaluationTypeParam) {
            // If evaluationType is present but service type isn't explicitly set, assume evaluation
            prefilledServices.type = "evaluation";
          } else if (languageFromParam || languageToParam || pageCountParam) {
            // If translation-related params are present, assume translation service
            prefilledServices.type = "translation";
          }

          if (urgencyParam) {
            prefilledServices.urgency = urgencyParam as ServiceInfo["urgency"];
          }
          if (deliveryParam) {
            prefilledServices.deliveryType =
              deliveryParam as ServiceInfo["deliveryType"];
          }
          if (evaluationTypeParam) {
            prefilledServices.evaluationType = evaluationTypeParam;
          }
          if (languageFromParam) {
            prefilledServices.languageFrom = languageFromParam;
          }
          if (languageToParam) {
            prefilledServices.languageTo = languageToParam;
          }
          if (pageCountParam) {
            prefilledServices.pageCount = parseInt(pageCountParam, 10);
          }
          if (specialInstructionsParam) {
            prefilledServices.specialInstructions = specialInstructionsParam; // Add this line
          }

          if (
            prefilledServices.type === "evaluation" &&
            !prefilledServices.evaluationType
          ) {
            // Default to the option shown first so the summary total is never $0.00.
            prefilledServices.evaluationType = "course";
          }
          resolvedServiceType = prefilledServices.type;
          updateOrderData("services", prefilledServices);
        }

        const stepParam = urlParams.get("step");
        if (stepParam) {
          const step = parseInt(stepParam, 10);
          const maxSteps = getStepTitles(resolvedServiceType).length;
          if (!isNaN(step) && step >= 0) {
            setCurrentStep(Math.min(step, maxSteps - 1));
          }
        }
      }
    };

    loadOrderData();
    markAsActive(orderDataRef.current); // Pass ref.current here
  }, [markAsActive, setOrderData, setOrderEditToken, setOrderId]); // Removed orderData from dependencies

  // Stop tracking when component unmounts or order is completed
  useEffect(() => {
    if (currentStep > totalSteps - 1) {
      setCurrentStep(totalSteps - 1);
    }
  }, [currentStep, totalSteps]);

  useEffect(() => {
    return () => {
      stopTracking();
    };
  }, [stopTracking]);

  // Persist progress for this tab so a refresh resumes the same order.
  useEffect(() => {
    if (!orderId) return;
    try {
      const docs = (orderData.documents || [])
        .filter((d) => d.status === "success" && d.path)
        .map((d) => ({
          id: d.id,
          name: d.name,
          size: d.size,
          type: d.type,
          path: d.path,
          status: "success",
        }));
      sessionStorage.setItem(
        WIZARD_SESSION_KEY,
        JSON.stringify({
          orderId,
          editToken: orderEditToken,
          step: currentStep,
          orderData: { ...orderData, documents: docs },
        })
      );
    } catch {
      // Storage may be unavailable (private mode); resume still works via ?orderId=.
    }
  }, [orderId, orderEditToken, currentStep, orderData]);

  // Early lead capture: save the contact as soon as a valid email is entered,
  // so an abandoned checkout is still recorded server-side.
  const captureLeadEarly = async () => {
    if (orderId || earlyCaptureRef.current) return;
    earlyCaptureRef.current = (async () => {
      await captureLeadEarlyInner();
    })();
    await earlyCaptureRef.current;
    earlyCaptureRef.current = null;
  };
  const earlyCaptureRef = useRef<Promise<void> | null>(null);
  const capturedOrderIdRef = useRef<string | null>(null);
  const captureLeadEarlyInner = async () => {
    if (orderId) return;
    const info = orderDataRef.current.customerInfo;
    if (!info.email || !EMAIL_RE.test(info.email.trim())) return;
    if (!info.firstName?.trim() || !info.lastName?.trim()) return;
    try {
      const { orderId: newOrderId, editToken } = await createOrder({
        ...info,
        email: info.email.trim(),
      });
      if (newOrderId) {
        capturedOrderIdRef.current = newOrderId;
        setOrderId(newOrderId);
        setOrderEditToken(editToken);
      }
    } catch (err) {
      console.error("OrderWizard: early lead capture failed", err);
    }
  };

  const validateStep = (step: number): string | null => {
    const svc = orderData.services;
    if (step === 1) {
      if (!svc.type) return "Please select a service type.";
      if (svc.type === "translation" && (!svc.languageFrom || !svc.languageTo)) {
        return "Please select both the original language and the target language.";
      }
      if (svc.type === "evaluation" && !svc.evaluationType) {
        return "Please select an evaluation type.";
      }
      if (svc.type === "expert" && !svc.visaType) {
        return "Please select a visa type.";
      }
      const docs = orderData.documents || [];
      if (docs.some((d) => d.status === "uploading" || d.status === "pending")) {
        return "Please wait for your documents to finish uploading.";
      }
      if (!docs.some((d) => d.status === "success")) {
        return "Please upload at least one document.";
      }
    }
    if (step === 2 && svc.deliveryType && svc.deliveryType !== "email") {
      const a = svc.shippingInfo;
      if (!a || !a.country || !a.address?.trim() || !a.city?.trim() || !a.state?.trim() || !a.zip?.trim()) {
        return "Please enter the full shipping address for mailed delivery.";
      }
    }
    return null;
  };

  const handleNext = async () => {
    setError(null);

    // Step 0: Save Customer Info or proceed if order already exists
    if (currentStep === 0) {
      if (earlyCaptureRef.current) {
        await earlyCaptureRef.current;
      }
      if (!orderId && capturedOrderIdRef.current) {
        // The email blur already created this order.
        setCurrentStep(currentStep + 1);
        markAsActive(orderData);
      } else if (!orderId) {
        // Only create order if it doesn't already exist (i.e., not resumed)
        let validationError = validateCustomerInfo(orderData.customerInfo);
        if (!validationError && !EMAIL_RE.test(orderData.customerInfo.email.trim())) {
          validationError = "Please enter a valid email address.";
        }
        if (validationError) {
          setError(validationError);
          return;
        }

        setIsSubmitting(true);
        try {
          const { orderId: newOrderId, editToken } = await createOrder(
            orderData.customerInfo
          );
          if (newOrderId) {
            setOrderId(newOrderId);
            setOrderEditToken(editToken);

            const servicesToCalculate =
              orderData.services || initialOrderData.services;
            const calculatedPrice = calculatePrice(servicesToCalculate);
            trackCheckoutStarted(orderData, newOrderId, calculatedPrice);

            setCurrentStep(currentStep + 1);

            markAsActive(orderData);
          } else {
            throw new Error("Failed to create order or retrieve ID.");
          }
        } catch (err: any) {
          console.error("OrderWizard: Error saving customer info:", err);
          setError(
            err.message || "Failed to save information. Please try again."
          );
        } finally {
          setIsSubmitting(false);
        }
      } else {
        setCurrentStep(currentStep + 1);
        markAsActive(orderData);
      }
    }
    // Final Step: Submit request (payment happens later after preview)
    else if (currentStep === totalSteps - 1) {
      if (!orderId) {
        setError("Missing order ID. Please restart your request.");
        return;
      }
      for (const step of [1, 2]) {
        const stepError = validateStep(step);
        if (stepError) {
          setError(stepError);
          setCurrentStep(step);
          return;
        }
      }
      const submittedServices = isTranslationFlow
        ? {
            ...orderData.services,
            previewStatus: "not_ready",
            unlockStatus: "not_available",
            translatorStatus: "unassigned",
          }
        : orderData.services;
      try {
        if (orderEditToken) {
          await updateOrderWithServices(
            orderId,
            submittedServices,
            orderEditToken,
            "submitted"
          );
        } else {
          const { error: updateError } = await supabase
            .from(ordersTable)
            .update({
              services: submittedServices,
              status: "submitted",
            })
            .eq("id", orderId);

          if (updateError) {
            throw updateError;
          }
        }
        stopTracking();
        clearWizardSession();
        onComplete({ ...orderData, orderId });
        navigate(`/order-success?orderId=${orderId}&mode=request-submitted`);
        return;
      } catch (err: any) {
        console.error("OrderWizard: Error submitting order request:", err);
        setError(err.message || "Failed to submit request. Please try again.");
        return;
      }
    }
    // Other Steps: Just move forward
    else if (currentStep < totalSteps - 1) {
      const stepError = validateStep(currentStep);
      if (stepError) {
        setError(stepError);
        return;
      }
      setCurrentStep(currentStep + 1);

      markAsActive(orderData);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);

      markAsActive(orderData);
    }
  };

  const renderCurrentStep = () => {
    switch (currentStep) {
      case 0:
        return (
          <CustomerInfoStep
            data={orderData.customerInfo}
            updateData={(data) => {
              updateOrderData("customerInfo", data);
              markAsActive(orderData);
            }}
            error={error}
            documents={orderData.documents} // Pass documents here
            onEmailBlur={captureLeadEarly}
          />
        );
      case 1:
        return (
          <ServiceAndDocumentStep
            serviceData={orderData.services}
            updateServiceData={(data) => {
              updateOrderData("services", data);
              markAsActive(orderData);
            }}
            documents={orderData.documents}
            updateDocuments={(docs) => {
              updateDocuments(docs);
              markAsActive(orderData);
            }}
            orderId={orderId}
            orderEditToken={orderEditToken}
          />
        );
      case 2:
        return (
          <DeliveryDetailsStep
            data={orderData.services}
            updateData={(data) => {
              updateOrderData("services", data);
              markAsActive(orderData);
            }}
            orderId={orderId} // Pass orderId here
            orderEditToken={orderEditToken}
          />
        );
      case 3:
        return (
          <ReviewStep
            orderData={orderData}
            onApplyCoupon={(code, label) => {
              updateOrderData("services", {
                ...orderData.services,
                couponCode: code,
                couponLabel: label,
              });
            }}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="container mx-auto py-12 px-4 grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
      {/* Main Content Area (Wizard Steps) - takes 2 columns */}
      <div className="md:col-span-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl font-bold text-center text-primary">
              Order Your Service
            </CardTitle>
            <CardDescription className="text-center">
              Complete the steps below to submit your order
            </CardDescription>

            <ProgressIndicator
              currentStep={currentStep}
              serviceType={orderData.services.type}
            />
          </CardHeader>

          <CardContent>
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}>
                {renderCurrentStep()}
              </motion.div>
            </AnimatePresence>
          </CardContent>

          <CardFooter>
            <div className="w-full space-y-3">
              {error && currentStep !== 0 && (
                <p className="text-sm text-red-500">{error}</p>
              )}
              <StepNavigation
                currentStep={currentStep}
                onBack={handleBack}
                onNext={handleNext}
                totalSteps={totalSteps}
                isSubmitting={isSubmitting}
                paymentProcessing={false}
                isStripeReady={true}
                nextButtonText={
                  currentStep === totalSteps - 1 ? "Submit Request" : undefined
                }
              />
            </div>
          </CardFooter>
        </Card>
      </div>

      {/* Sidebar Area - takes 1 column */}
      <div className="md:col-span-1 space-y-6">
        {/* Order Summary Sidebar */}
        <OrderSummarySidebar orderData={orderData} />

        {/* Social Proof Section */}
        <SocialProofSection />
      </div>

      {/* Conditionally Render Evalyn Assistant (Step 2 onwards) */}
      {currentStep >= 2 && <EvalynAssistant />}
    </div>
  );
};

export default OrderWizard;
