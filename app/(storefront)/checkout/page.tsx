"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  ChevronRight,
  ShieldCheck,
  Truck,
  CreditCard,
  Smartphone,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  Send,
} from "lucide-react";
import { useCart } from "../../../lib/store/cart";
import { formatPrice } from "../../../lib/utils";
import { useStorefrontConfig } from "../../../lib/store/storefrontConfig";
import {
  createOrder,
  fetchCheckoutQuote,
  getApiErrorMessage,
  getStoredAttribution,
  initializePaystackPayment,
  publicApi,
  submitManualMoMoPayment,
  trackEvent,
  type ApiSchemas,
} from "../../../lib/api";

const REGION_LABELS: Record<string, string> = {
  "greater-accra": "Greater Accra",
  ashanti: "Ashanti Region (Kumasi)",
  western: "Western Region (Takoradi)",
  central: "Central Region (Cape Coast)",
  eastern: "Eastern Region (Koforidua)",
  other: "Other Regions",
};

type CheckoutPaymentChoice = "momo_paystack" | "direct_momo" | "cash_on_delivery";

function toNumber(value: string | number | null | undefined): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { items, subtotal: cartSubtotal, clearCart } = useCart();
  const { sections } = useStorefrontConfig();

  // Store policies (prefer live /api/v1/storefront/config, fallback to cmsStore)
  const [policies, setPolicies] = useState(sections.policies);

  useEffect(() => {
    trackEvent("checkout_initiated", undefined, { immediate: true });
    let active = true;
    void publicApi
      .GET("/api/v1/storefront/config")
      .then(({ data, response }) => {
        if (!active || !response.ok || !data?.policies) return;
        setPolicies({
          freeDeliveryThreshold: toNumber(data.policies.free_delivery_threshold),
          accraDeliveryFee: toNumber(data.policies.accra_delivery_fee),
          outsideAccraDeliveryFee: toNumber(data.policies.outside_accra_delivery_fee),
          whatsappNumber: data.policies.whatsapp_number,
          momoNumber: data.policies.momo_number,
          momoAccountName: data.policies.momo_account_name,
        });
      })
      .catch(() => {
        // Keep fallback policies
      });
    return () => {
      active = false;
    };
  }, []);

  // Form State
  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    email: "",
    region: "greater-accra",
    city: "",
    landmark: "",
    notes: "",
  });

  const [paymentMethod, setPaymentMethod] =
    useState<CheckoutPaymentChoice>("momo_paystack");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Live backend quote
  const [quote, setQuote] = useState<ApiSchemas["QuoteResponse"] | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);

  // Direct MoMo second step (after order is created)
  const [pendingMoMoOrder, setPendingMoMoOrder] =
    useState<ApiSchemas["OrderResponse"] | null>(null);
  const [momoTxRef, setMomoTxRef] = useState("");
  const [momoSenderPhone, setMomoSenderPhone] = useState("");
  const [momoNotes, setMomoNotes] = useState("");
  const [submittingMoMo, setSubmittingMoMo] = useState(false);

  const deliveryRegionLabel = REGION_LABELS[formData.region] ?? "Greater Accra";

  const quoteItemsPayload = useMemo(
    () =>
      items.map((item) => ({
        product_id: item.productId,
        variant_id: item.variantId ?? null,
        quantity: item.quantity,
      })),
    [items]
  );

  // Fetch authoritative quote whenever cart items or delivery region change
  useEffect(() => {
    if (quoteItemsPayload.length === 0) return;

    let active = true;

    void fetchCheckoutQuote({
      items: quoteItemsPayload,
      delivery_region: deliveryRegionLabel,
    })
      .then((res) => {
        if (!active) return;
        setQuote(res);
      })
      .catch(() => {
        if (!active) return;
        setQuote(null);
      })
      .finally(() => {
        if (active) setQuoteLoading(false);
      });

    return () => {
      active = false;
    };
  }, [quoteItemsPayload, deliveryRegionLabel]);

  const activeQuote = quoteItemsPayload.length > 0 ? quote : null;

  const isFreeDelivery = activeQuote
    ? activeQuote.free_delivery_applied
    : cartSubtotal >= policies.freeDeliveryThreshold;

  const subtotal = activeQuote ? toNumber(activeQuote.subtotal) : cartSubtotal;
  const deliveryFee = activeQuote
    ? toNumber(activeQuote.delivery_fee)
    : isFreeDelivery
      ? 0
      : formData.region === "greater-accra"
        ? policies.accraDeliveryFee
        : policies.outsideAccraDeliveryFee;
  const grandTotal = activeQuote ? toNumber(activeQuote.total) : subtotal + deliveryFee;
  const hasPreOrder = activeQuote ? activeQuote.is_pre_order : items.some((i) => i.isPreOrder);
  const canCheckout = activeQuote ? activeQuote.can_checkout : true;

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!canCheckout) {
      setErrorMessage(
        quote?.validation_errors?.join(" ") ||
          "One or more items in your bag cannot be checked out."
      );
      return;
    }

    setIsSubmitting(true);

    try {
      const digitalAddressMatch = formData.landmark.match(/[A-Z]{2}-\d{3,4}-\d{3,4}/i);
      const attribution = getStoredAttribution();

      const createdOrder = await createOrder({
        customer_name: formData.fullName.trim(),
        customer_phone: formData.phone.trim(),
        customer_email: formData.email.trim() || null,
        delivery_region: deliveryRegionLabel,
        delivery_address: `${formData.city.trim()}${
          formData.landmark.trim() ? `, ${formData.landmark.trim()}` : ""
        }`,
        digital_address: digitalAddressMatch ? digitalAddressMatch[0].toUpperCase() : null,
        delivery_notes: formData.notes.trim() || null,
        payment_method: paymentMethod,
        source_channel: attribution.source_channel,
        utm_source: attribution.utm_source ?? null,
        utm_medium: attribution.utm_medium ?? null,
        utm_campaign: attribution.utm_campaign ?? null,
        items: quoteItemsPayload,
      });

      if (paymentMethod === "momo_paystack") {
        const callbackUrl = `${window.location.origin}/checkout/callback`;
        const initRes = await initializePaystackPayment(
          createdOrder.reference,
          callbackUrl
        );

        if (initRes.authorization_url) {
          window.location.href = initRes.authorization_url;
          return;
        }

        // Fallback if gateway returned no redirect URL
        clearCart();
        router.push(`/checkout/success?reference=${encodeURIComponent(createdOrder.reference)}`);
        return;
      }

      if (paymentMethod === "direct_momo") {
        setPendingMoMoOrder(createdOrder);
        setMomoSenderPhone(formData.phone.trim());
        setIsSubmitting(false);
        return;
      }

      // Cash on Delivery
      clearCart();
      router.push(
        `/checkout/success?reference=${encodeURIComponent(createdOrder.reference)}&method=cash_on_delivery`
      );
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, "Unable to complete checkout. Please try again.")
      );
      setIsSubmitting(false);
    }
  };

  const handleDirectMoMoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingMoMoOrder) return;

    setErrorMessage(null);
    setSubmittingMoMo(true);

    try {
      await submitManualMoMoPayment({
        order_reference: pendingMoMoOrder.reference,
        transaction_reference: momoTxRef.trim(),
        sender_phone: momoSenderPhone.trim() || null,
        notes: momoNotes.trim() || null,
      });

      clearCart();
      router.push(
        `/checkout/success?reference=${encodeURIComponent(pendingMoMoOrder.reference)}&method=direct_momo`
      );
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, "Failed to submit Mobile Money receipt. Please check your transaction ID.")
      );
    } finally {
      setSubmittingMoMo(false);
    }
  };

  // Step 2 UI: Direct MoMo Receipt Submission
  if (pendingMoMoOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:py-16">
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-stone-200 shadow-xs space-y-6">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#475438]">
              Order Created: {pendingMoMoOrder.reference}
            </span>
            <h1 className="mt-1 text-2xl font-serif font-medium text-stone-900">
              Complete Direct Mobile Money Transfer
            </h1>
            <p className="mt-2 text-xs text-stone-600 leading-relaxed">
              Transfer{" "}
              <strong className="text-stone-900">
                {formatPrice(toNumber(pendingMoMoOrder.total))}
              </strong>{" "}
              to the merchant account below, then submit your MoMo Transaction ID for verification.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#EBE5DC] space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-stone-500">MoMo Number</span>
              <span className="font-mono font-bold text-stone-900">{policies.momoNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Account Name</span>
              <span className="font-semibold text-stone-900">{policies.momoAccountName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Reference to Use</span>
              <span className="font-mono font-bold text-[#475438]">
                {pendingMoMoOrder.reference}
              </span>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start space-x-2 text-xs text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleDirectMoMoSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                MoMo Transaction ID *
              </label>
              <input
                required
                minLength={3}
                type="text"
                value={momoTxRef}
                onChange={(e) => setMomoTxRef(e.target.value)}
                placeholder="e.g. 29481029481"
                className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-hidden focus:border-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Sender Phone Number *
              </label>
              <input
                required
                type="tel"
                value={momoSenderPhone}
                onChange={(e) => setMomoSenderPhone(e.target.value)}
                placeholder="024 123 4567"
                className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-hidden focus:border-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Notes (Optional)
              </label>
              <input
                type="text"
                value={momoNotes}
                onChange={(e) => setMomoNotes(e.target.value)}
                placeholder="e.g. Sent from MTN MoMo"
                className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-hidden focus:border-stone-900"
              />
            </div>

            <button
              type="submit"
              disabled={submittingMoMo}
              className="w-full h-12 bg-stone-900 hover:bg-black text-white text-xs uppercase tracking-[0.16em] font-semibold rounded-full flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
            >
              {submittingMoMo ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Submitting Receipt...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Submit Payment Receipt</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (items.length === 0 && !isSubmitting) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-2xl font-serif font-medium text-stone-900">Your bag is empty</h1>
        <p className="mt-2 text-xs sm:text-sm text-stone-500">
          Add items to your bag before proceeding to checkout.
        </p>
        <Link
          href="/shop"
          className="mt-6 inline-flex px-6 py-3 rounded-full bg-stone-900 text-white text-xs font-semibold uppercase tracking-wider"
        >
          Browse Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Breadcrumbs */}
      <nav className="flex items-center space-x-2 text-xs text-stone-500 mb-6">
        <Link href="/" className="hover:text-stone-900 transition-colors">
          Home
        </Link>
        <ChevronRight className="w-3 h-3 text-stone-400" />
        <Link href="/cart" className="hover:text-stone-900 transition-colors">
          Bag
        </Link>
        <ChevronRight className="w-3 h-3 text-stone-400" />
        <span className="text-stone-900 font-medium">Checkout</span>
      </nav>

      <h1 className="text-2xl sm:text-3xl font-serif text-stone-900 font-medium mb-6">
        Checkout
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Checkout Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-8">
          {errorMessage && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start space-x-3 text-xs text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {quote && !quote.can_checkout && quote.validation_errors && quote.validation_errors.length > 0 && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-1"
            >
              <strong className="font-semibold block">Inventory Notice:</strong>
              {quote.validation_errors.map((msg, idx) => (
                <p key={idx}>{msg}</p>
              ))}
            </div>
          )}

          {/* Notice for Pre-orders */}
          {hasPreOrder && (
            <div className="p-4 rounded-xl bg-[#FAF3EE] border border-[#E8D4C5] flex items-start space-x-3 text-xs text-[#964F27]">
              <Clock className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <strong className="font-semibold block">Pre-Order Fulfillment:</strong>
                <span>
                  One or more items in this order are pre-orders. Your order will dispatch based on the
                  stated batch date. We will keep you updated via SMS &amp; WhatsApp!
                </span>
              </div>
            </div>
          )}

          {/* Section 1: Contact & Delivery */}
          <div className="bg-white p-6 sm:p-7 rounded-2xl border border-stone-200 shadow-xs space-y-5">
            <div className="flex items-center space-x-2 border-b border-stone-100 pb-3">
              <span className="w-6 h-6 rounded-full bg-stone-900 text-white text-xs font-bold flex items-center justify-center">
                1
              </span>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-900">
                Delivery &amp; Contact Information
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Full Name *
                </label>
                <input
                  required
                  type="text"
                  name="fullName"
                  placeholder="e.g. Afia Mensah"
                  value={formData.fullName}
                  onChange={handleInputChange}
                  className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-hidden focus:border-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  WhatsApp / Phone Number *
                </label>
                <input
                  required
                  type="tel"
                  name="phone"
                  placeholder="024 123 4567"
                  value={formData.phone}
                  onChange={handleInputChange}
                  className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-hidden focus:border-stone-900"
                />
                <span className="text-[10px] text-stone-400 mt-1 block">
                  Used for SMS tracking links and rider coordination.
                </span>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Email Address (Optional)
                </label>
                <input
                  type="email"
                  name="email"
                  placeholder="afia@example.com"
                  value={formData.email}
                  onChange={handleInputChange}
                  className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-hidden focus:border-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Region *
                </label>
                <select
                  name="region"
                  value={formData.region}
                  onChange={handleInputChange}
                  className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-hidden focus:border-stone-900"
                >
                  <option value="greater-accra">Greater Accra</option>
                  <option value="ashanti">Ashanti Region (Kumasi)</option>
                  <option value="western">Western Region (Takoradi)</option>
                  <option value="central">Central Region (Cape Coast)</option>
                  <option value="eastern">Eastern Region (Koforidua)</option>
                  <option value="other">Other Regions</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  City / Suburb / Town *
                </label>
                <input
                  required
                  type="text"
                  name="city"
                  placeholder="e.g. East Legon / Osu / Ahodwo"
                  value={formData.city}
                  onChange={handleInputChange}
                  className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-hidden focus:border-stone-900"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Digital Address / Prominent Landmark *
                </label>
                <input
                  required
                  type="text"
                  name="landmark"
                  placeholder="e.g. GA-183-9201, Near Shell Filling Station"
                  value={formData.landmark}
                  onChange={handleInputChange}
                  className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-hidden focus:border-stone-900"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Delivery Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  name="notes"
                  placeholder="e.g. Call at the gate or leave with reception"
                  value={formData.notes}
                  onChange={handleInputChange}
                  className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-hidden focus:border-stone-900"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Payment Method */}
          <div className="bg-white p-6 sm:p-7 rounded-2xl border border-stone-200 shadow-xs space-y-4">
            <div className="flex items-center space-x-2 border-b border-stone-100 pb-3">
              <span className="w-6 h-6 rounded-full bg-stone-900 text-white text-xs font-bold flex items-center justify-center">
                2
              </span>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-900">
                Payment Method
              </h2>
            </div>

            <div className="space-y-3">
              <label
                className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-colors ${
                  paymentMethod === "momo_paystack"
                    ? "border-stone-900 bg-stone-50"
                    : "border-stone-200 hover:border-stone-300"
                }`}
              >
                <div className="flex items-center space-x-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "momo_paystack"}
                    onChange={() => setPaymentMethod("momo_paystack")}
                    className="accent-stone-900"
                  />
                  <CreditCard className="w-4 h-4 text-[#475438]" />
                  <div>
                    <span className="text-xs font-semibold text-stone-900 block">
                      Paystack (MTN MoMo, Telecel Cash &amp; Card)
                    </span>
                    <span className="text-[11px] text-stone-500">
                      Instant, secure checkout with automatic payment confirmation
                    </span>
                  </div>
                </div>
              </label>

              <label
                className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-colors ${
                  paymentMethod === "direct_momo"
                    ? "border-stone-900 bg-stone-50"
                    : "border-stone-200 hover:border-stone-300"
                }`}
              >
                <div className="flex items-center space-x-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "direct_momo"}
                    onChange={() => setPaymentMethod("direct_momo")}
                    className="accent-stone-900"
                  />
                  <Smartphone className="w-4 h-4 text-amber-500" />
                  <div>
                    <span className="text-xs font-semibold text-stone-900 block">
                      Direct Mobile Money Transfer
                    </span>
                    <span className="text-[11px] text-stone-500">
                      Send to {policies.momoNumber} ({policies.momoAccountName}) &amp; submit your Transaction ID
                    </span>
                  </div>
                </div>
              </label>

              <label
                className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-colors ${
                  paymentMethod === "cash_on_delivery"
                    ? "border-stone-900 bg-stone-50"
                    : "border-stone-200 hover:border-stone-300"
                }`}
              >
                <div className="flex items-center space-x-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "cash_on_delivery"}
                    onChange={() => setPaymentMethod("cash_on_delivery")}
                    className="accent-stone-900"
                  />
                  <Truck className="w-4 h-4 text-stone-600" />
                  <div>
                    <span className="text-xs font-semibold text-stone-900 block">
                      Cash on Delivery (Greater Accra Only)
                    </span>
                    <span className="text-[11px] text-stone-500">
                      Pay cash or MoMo directly to the dispatch rider upon inspection
                    </span>
                  </div>
                </div>
              </label>
            </div>
          </div>

          {/* Place Order CTA */}
          <button
            type="submit"
            disabled={isSubmitting || !canCheckout}
            className="w-full h-14 bg-stone-900 hover:bg-black text-white text-xs uppercase tracking-[0.16em] font-semibold rounded-full flex items-center justify-center space-x-2 transition-all shadow-md disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Processing Order...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>
                  {paymentMethod === "momo_paystack"
                    ? `Proceed to Paystack (${formatPrice(grandTotal)})`
                    : paymentMethod === "direct_momo"
                      ? `Create Order & Submit MoMo (${formatPrice(grandTotal)})`
                      : `Confirm & Place Order (${formatPrice(grandTotal)})`}
                </span>
              </>
            )}
          </button>
        </form>

        {/* Order Summary Column */}
        <div className="lg:col-span-5 bg-stone-50 p-6 sm:p-7 rounded-2xl border border-stone-200 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-stone-900">
              Order Summary ({items.length} {items.length === 1 ? "item" : "items"})
            </h3>
            {quoteLoading && (
              <span className="text-[11px] text-stone-400 flex items-center space-x-1">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Updating...</span>
              </span>
            )}
          </div>

          {/* Mini Items List */}
          <div className="divide-y divide-stone-200 max-h-80 overflow-y-auto pr-1">
            {items.map((item) => (
              <div key={item.id} className="py-3 flex items-center space-x-3 text-xs">
                <div
                  className="relative aspect-[3/4] w-12 overflow-hidden rounded bg-stone-100 shrink-0"
                  style={{ position: "relative" }}
                >
                  <Image
                    src={item.image}
                    alt={item.productName}
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-stone-900 truncate">{item.productName}</div>
                  <div className="text-stone-500 text-[11px]">
                    Qty: {item.quantity} • {item.size} • {item.color}
                  </div>
                </div>
                <div className="font-semibold text-stone-900">
                  {formatPrice(item.price * item.quantity)}
                </div>
              </div>
            ))}
          </div>

          {/* Cost Totals */}
          <div className="space-y-2.5 text-xs sm:text-sm text-stone-600 pt-4 border-t border-stone-200">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-medium text-stone-900">{formatPrice(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery Fee ({deliveryRegionLabel})</span>
              <span className="font-medium text-stone-900">
                {deliveryFee === 0 ? "FREE" : formatPrice(deliveryFee)}
              </span>
            </div>
            <div className="flex justify-between text-base font-bold text-stone-900 pt-3 border-t border-stone-200">
              <span>Total Payable</span>
              <span>{formatPrice(grandTotal)}</span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white border border-stone-200 text-xs text-stone-600 space-y-2">
            <div className="flex items-center space-x-2 text-[#475438] font-semibold">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Buyer Protection &amp; Guarantee</span>
            </div>
            <p className="text-[11px] leading-relaxed text-stone-500">
              Every piece from Cyn&apos;s Hub undergoes quality assurance before dispatch. 7-day hassle-free
              exchanges on unworn pieces.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
