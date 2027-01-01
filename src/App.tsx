import { lazy, Suspense, useEffect } from "react"; // Import useEffect
import { Routes, Route, Navigate } from "react-router-dom";
import { usePostHog } from "posthog-js/react"; // Import usePostHog
import Layout from "./components/Layout"; // Import the Layout component
import Home from "./components/home";
import OrderPage from "./components/OrderPage";
import TranslationServices from "./components/TranslationServices";
import EvaluationServices from "./components/EvaluationServices";
import ExpertOpinionLetters from "./components/ExpertOpinionLetters";
import PageHead from "./components/PageHead";
import AgentsPage from "./pages/AgentsPage";
const CityServicePage = lazy(() => import("./components/markets/CityServicePage"));
const MarketsIndex = lazy(() => import("./pages/MarketsIndex"));
import AboutUs from "./components/AboutUs";
import ContactUs from "./components/ContactUs";
import Login from "./components/Auth/Login"; // Import Login
import Register from "./components/Auth/Register"; // Import Register
import ProtectedRoute from "./components/Auth/ProtectedRoute";
import AdminDashboard from "./pages/AdminDashboard";
import QuotePage from "./components/QuotePage"; // Import QuotePage
// import OrderWizard from "./pages/OrderWizard";
import OrderWizard from "./components/order/OrderWizard";
import OrderWizardV2 from "./components/order/OrderWizardV2";
import OrderWizardConciergeVariant from "./components/order/OrderWizardConciergeVariant";
import OrderSuccessPage from "./components/OrderSuccessPage"; // Import OrderSuccessPage
import PricingPage from "./components/PricingPage"; // Import PricingPage
import PrivacyPolicy from "./components/PrivacyPolicy"; // Import PrivacyPolicy
import TermsOfService from "./components/TermsOfService"; // Import TermsOfService
import ContactSuccessPage from "./components/ContactSuccessPage"; // Import ContactSuccessPage
import FAQPage from "./components/FAQPage"; // Import FAQPage
// Import Use Case components
import AllUseCases from "./components/use-cases/AllUseCases";
import ImmigrationUseCase from "./components/use-cases/ImmigrationUseCase";
import AcademicUseCase from "./components/use-cases/AcademicUseCase";
import EmploymentUseCase from "./components/use-cases/EmploymentUseCase";
import { QuotePaymentPage } from "./components/QuotePaymentPage"; // Import the new payment page
import QuotePaymentSuccessPage from "./components/QuotePaymentSuccessPage";
import { PaymentSuccessPage } from "./components/PaymentSuccessPage"; // Import the payment success page
import OrderReviewPage from "./components/OrderReviewPage";
import { OrderProvider } from "./contexts/OrderContext"; // Import the OrderProvider
import { QuoteDetailsPage } from "./pages/QuoteDetailsPage"; // Import QuoteDetailsPage
import FunnelDashboard from "./pages/FunnelDashboard";
import VoiceAssistantPage from "./pages/VoiceAssistantPage";
import PracticeOSAppPage from "./pages/PracticeOSAppPage";
const PdfWorkspacePage = lazy(() => import("./pages/PdfWorkspacePage"));
import { Toaster } from "@/components/ui/toaster"; // Import Toaster

function App() {
  const posthog = usePostHog(); // Get PostHog instance

  // Send manual event on component mount
  useEffect(() => {
    if (posthog) {
      posthog.capture("app_loaded", { component: "App" });
    }
  }, [posthog]);

  return (
    <Suspense fallback={<p>Loading...</p>}>
      <OrderProvider>
        {" "}
        {/* Wrap Routes with OrderProvider */}
        <Routes>
          {/* Public Routes with Layout */}
          <Route
            path="/"
            element={
              <Layout>
<PageHead title="CreditEval | Certified Translation & Evaluation Services" description="Fast, accurate, and trusted document translation and credential evaluation services for immigration, education, and employment. USCIS accepted." canonical="https://crediteval.com/" />
                                <Home />
              </Layout>
            }
          />
          <Route
            path="/translation"
            element={
              <Layout>
<PageHead title="Certified Translation Services | CreditEval" description="Certified document translation for USCIS, universities, and employers. Submit for free, review a watermarked preview, and pay only when ready." canonical="https://crediteval.com/translation" />
                                <TranslationServices />
              </Layout>
            }
          />
          <Route
            path="/certified-translations/:citySlug"
            element={
              <Layout>
                <CityServicePage service="translation" />
              </Layout>
            }
          />
          <Route
            path="/markets"
            element={
              <Layout>
<PageHead title="City Markets | CreditEval" description="CreditEval services by city." canonical="https://crediteval.com/markets" />
                                <MarketsIndex />
              </Layout>
            }
          />
          <Route path="/agents" element={<AgentsPage />} />
          <Route
            path="/pdf"
            element={
              <Layout>
                <PdfWorkspacePage />
              </Layout>
            }
          />
          <Route path="/call" element={<Navigate to="/contact" replace />} />
          <Route
            path="/voice"
            element={
              <Layout>
                <VoiceAssistantPage />
              </Layout>
            }
          />
          <Route
            path="/app"
            element={
              <Layout>
                <PracticeOSAppPage />
              </Layout>
            }
          />
          <Route
            path="/evaluation"
            element={
              <Layout>
<PageHead title="Credential Evaluation Services | CreditEval" description="Document-by-document and course-by-course credential evaluations showing the U.S. equivalency of foreign degrees." canonical="https://crediteval.com/evaluation" />
                                <EvaluationServices />
              </Layout>
            }
          />
          <Route
            path="/credential-evaluation-services/:citySlug"
            element={
              <Layout>
                <CityServicePage service="evaluation" />
              </Layout>
            }
          />
          <Route
            path="/expert-opinion"
            element={
              <Layout>
                <PageHead
                  title="Expert Opinion Letter for NIW | CreditEval"
                  canonical="https://crediteval.com/expert-opinion"
                />
                <ExpertOpinionLetters />
              </Layout>
            }
          />
          <Route
            path="/expert-opinion-letters/:citySlug"
            element={
              <Layout>
                <CityServicePage service="expertOpinion" />
              </Layout>
            }
          />
          <Route
            path="/about"
            element={
              <Layout>
<PageHead title="About Us | CreditEval" description="Learn about CreditEval, providing credential evaluation and certified translation services." canonical="https://crediteval.com/about" />
                                <AboutUs />
              </Layout>
            }
          />
          <Route
            path="/contact"
            element={
              <Layout>
<PageHead title="Contact Us | CreditEval" description="Contact CreditEval about certified translation, credential evaluation, or expert opinion letters." canonical="https://crediteval.com/contact" />
                                <ContactUs />
              </Layout>
            }
          />
          <Route
            path="/quote"
            element={
              <Layout>
<PageHead title="Get a Quote | CreditEval" description="Request a quote for certified translation, credential evaluation, or an expert opinion letter." canonical="https://crediteval.com/quote" />
                                <QuotePage />
              </Layout>
            }
          />{" "}
          {/* Add QuotePage route with Layout */}
          <Route
            path="/pricing"
            element={
              <Layout>
<PageHead title="Pricing | CreditEval" description="Pricing for certified translations ($24.99/page), credential evaluations ($85 document-by-document, $150 course-by-course), and expert opinion letters ($599)." canonical="https://crediteval.com/pricing" />
                                <PricingPage />
              </Layout>
            }
          />{" "}
          {/* Add PricingPage route with Layout */}
          <Route
            path="/privacy-policy"
            element={
              <Layout>
<PageHead title="Privacy Policy | CreditEval" description="How CreditEval collects, uses, and protects your information." canonical="https://crediteval.com/privacy-policy" />
                                <PrivacyPolicy />
              </Layout>
            }
          />{" "}
          {/* Add Privacy Policy route */}
          <Route
            path="/terms-of-service"
            element={
              <Layout>
<PageHead title="Terms of Service | CreditEval" description="Terms of service for CreditEval translation, evaluation, and expert opinion letter services." canonical="https://crediteval.com/terms-of-service" />
                                <TermsOfService />
              </Layout>
            }
          />{" "}
          {/* Add Terms of Service route */}
          <Route
            path="/contact-success"
            element={
              <Layout>
                <ContactSuccessPage />
              </Layout>
            }
          />{" "}
          {/* Add Contact Success route */}
          <Route
            path="/faq"
            element={
              <Layout>
<PageHead title="Frequently Asked Questions | CreditEval" description="Answers to common questions about CreditEval translations, evaluations, and expert opinion letters." canonical="https://crediteval.com/faq" />
                                <FAQPage />
              </Layout>
            }
          />{" "}
          {/* Add FAQ route */}
          {/* Add Use Case Routes */}
          <Route
            path="/use-cases"
            element={
              <Layout>
<PageHead title="Use Cases | CreditEval" description="How CreditEval supports immigration, academic, and employment needs." canonical="https://crediteval.com/use-cases" />
                                <AllUseCases />
              </Layout>
            }
          />
          <Route
            path="/use-cases/immigration"
            element={
              <Layout>
<PageHead title="Immigration Translation & Evaluation | CreditEval" description="Certified translations and credential evaluations for immigration applications." canonical="https://crediteval.com/use-cases/immigration" />
                                <ImmigrationUseCase />
              </Layout>
            }
          />
          <Route
            path="/use-cases/academic"
            element={
              <Layout>
<PageHead title="Academic Credential Evaluation | CreditEval" description="Credential evaluations and translations for university admissions." canonical="https://crediteval.com/use-cases/academic" />
                                <AcademicUseCase />
              </Layout>
            }
          />
          <Route
            path="/use-cases/employment"
            element={
              <Layout>
<PageHead title="Employment Credential Evaluation | CreditEval" description="Credential evaluations and translations for employment and licensing." canonical="https://crediteval.com/use-cases/employment" />
                                <EmploymentUseCase />
              </Layout>
            }
          />
          {/* <Route path="/faq" element={<Layout><FAQPage /></Layout>} /> */}{" "}
          {/* REMOVED Duplicate FAQ route */}
          <Route
            path="/order-wizard"
            element={
              <Layout>
<PageHead title="Start Your Order | CreditEval" description="Start a certified translation, credential evaluation, or expert opinion letter order." canonical="https://crediteval.com/order-wizard" />
                                <OrderWizard />
              </Layout>
            }
          />{" "}
          <Route
            path="/order1"
            element={
              <Layout>
                <OrderWizardConciergeVariant />
              </Layout>
            }
          />
          <Route
            path="/order2"
            element={
              <Layout>
                <OrderWizardV2 />
              </Layout>
            }
          />
          {/* Add Layout */}
          {/* Routes without standard Layout (Auth, Order Process, Admin, Quote Payment) */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          {/* <Route path="/order-wizard" element={<OrderWizard />} /> */}{" "}
          {/* Moved to Layout routes */}
          <Route path="/order-success" element={<OrderSuccessPage />} />{" "}
          {/* Existing order success page */}
          <Route
            path="/payment-success"
            element={<PaymentSuccessPage />}
          />{" "}
          {/* Add quote payment success route */}
          <Route path="/quote-success" element={<QuotePaymentSuccessPage />} />
          <Route
            path="/quote-payment/:quoteId"
            element={<QuotePaymentPage />}
          />{" "}
          {/* Add quote payment page route */}
          <Route
            path="/order-review/:orderId"
            element={
              <Layout>
                <OrderReviewPage />
              </Layout>
            }
          />
          {/* Protected Routes */}
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<FunnelDashboard />} />
            <Route
              path="/order"
              element={
                <Layout>
                  <OrderPage />
                </Layout>
              }
            />{" "}
            {/* Add Layout */}
            {/* <Route path="/order-wizard" element={<OrderWizard />} /> */}{" "}
            {/* Moved to public */}
            {/* <Route path="/dashboard" element={<AdminDashboard />} /> */}{" "}
            {/* Removed duplicate dashboard route */}
            <Route path="/admin" element={<AdminDashboard />} />{" "}
            {/* Keep /admin as the route */}
            <Route path="/admin/quotes" element={<AdminDashboard />} />
            <Route path="/admin/orders" element={<AdminDashboard />} />
            <Route path="/admin/clients" element={<AdminDashboard />} />
            <Route path="/admin/settings" element={<AdminDashboard />} />
            <Route path="/admin/create-quote" element={<AdminDashboard />} />
            <Route path="/admin/quotes/:id" element={<AdminDashboard />} />
            {/* Add other protected routes here */}
          </Route>
        </Routes>
        <Toaster />
      </OrderProvider>{" "}
      {/* Close OrderProvider */}
    </Suspense>
  );
}

export default App;
