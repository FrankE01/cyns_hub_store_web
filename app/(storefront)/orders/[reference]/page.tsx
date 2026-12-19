"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  MapPin,
  Package,
  Phone,
  Send,
  Truck,
} from "lucide-react";
import {
  BRAND_FALLBACK_IMAGE,
  fetchOrderByReference,
  getApiErrorMessage,
  initializePaystackPayment,
  submitManualMoMoPayment,
  type ApiSchemas,
} from "../../../../lib/api";
import { formatPrice } from "../../../../lib/utils";

const FULFILLMENT_STEPS: {
  key: ApiSchemas["FulfillmentStatus"];
  label: string;
}[] = [
  { key: "awaiting_payment", label: "Order Placed" },
  { key: "processing", label: "Processing" },
  { key: "ready_for_dispatch", label: "Ready for Dispatch" },
  { key: "out_for_delivery", label: "Out for Delivery" },
  { key: "completed", label: "Delivered" },
];

function getStepIndex(status: ApiSchemas["FulfillmentStatus"]): number {
  if (status === "awaiting_stock") return 1;
  const idx = FULFILLMENT_STEPS.findIndex((s) => s.key === status);
  return idx >= 0 ? idx : 0;
}

function toNumber(value: string | number | null | undefined): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function formatDate(iso?: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function OrderTrackingContent() {
  const params = useParams<{ reference: string }>();
  const searchParams = useSearchParams();

  const reference = decodeURIComponent(params?.reference ?? "");
  const initialPhone = searchParams.get("phone") ?? "";

  const [phoneInput, setPhoneInput] = useState(initialPhone);
  const [submittedPhone, setSubmittedPhone] = useState(initialPhone);
  const [lookupAttempt, setLookupAttempt] = useState(0);

  const [order, setOrder] = useState<ApiSchemas["OrderResponse"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Payment retry / manual MoMo submission state
  const [retryingPaystack, setRetryingPaystack] = useState(false);
  const [showMoMoForm, setShowMoMoForm] = useState(false);
  const [momoTxRef, setMomoTxRef] = useState("");
  const [momoSenderPhone, setMomoSenderPhone] = useState("");
  const [momoSubmitting, setMomoSubmitting] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  useEffect(() => {
    if (!reference) return;
    let active = true;

    void fetchOrderByReference(reference, submittedPhone || undefined)
      .then((data) => {
        if (!active) return;
        setOrder(data);
        setErrorMessage(null);
      })
      .catch((err) => {
        if (!active) return;
        setOrder(null);
        setErrorMessage(
          getApiErrorMessage(
            err,
            "We couldn't find an order matching that reference. Try verifying with the phone number used at checkout."
          )
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reference, submittedPhone, lookupAttempt]);

  const handlePhoneVerify = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);
    setSubmittedPhone(phoneInput.trim());
    setLookupAttempt((n) => n + 1);
  };

  const handlePaystackRetry = async () => {
    if (!order) return;
    setPaymentError(null);
    setRetryingPaystack(true);
    try {
      const callbackUrl = `${window.location.origin}/checkout/callback`;
      const init = await initializePaystackPayment(order.reference, callbackUrl);
      if (init.authorization_url) {
        window.location.href = init.authorization_url;
        return;
      }
      setPaymentError("Payment gateway did not return a redirect URL.");
    } catch (err) {
      setPaymentError(getApiErrorMessage(err, "Unable to start Paystack payment."));
    } finally {
      setRetryingPaystack(false);
    }
  };

  const handleMoMoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setPaymentError(null);
    setPaymentMessage(null);
    setMomoSubmitting(true);
    try {
      await submitManualMoMoPayment({
        order_reference: order.reference,
        transaction_reference: momoTxRef.trim(),
        sender_phone: momoSenderPhone.trim() || order.customer_phone,
      });
      setPaymentMessage(
        "Your Mobile Money receipt has been submitted for verification."
      );
      setShowMoMoForm(false);
      setMomoTxRef("");
    } catch (err) {
      setPaymentError(
        getApiErrorMessage(err, "Unable to submit Mobile Money receipt.")
      );
    } finally {
      setMomoSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-stone-900 mx-auto" />
        <p className="text-xs uppercase tracking-[0.2em] text-stone-500">
          Loading Order {reference}...
        </p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 sm:py-20">
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-stone-200 shadow-xs space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-stone-100 text-stone-700 flex items-center justify-center mx-auto">
              <Package className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-serif font-medium text-stone-900">
              Track Order {reference}
            </h1>
            {errorMessage && (
              <p className="text-xs text-red-600 leading-relaxed">{errorMessage}</p>
            )}
          </div>

          <form onSubmit={handlePhoneVerify} className="space-y-4">
            <div>
              <label
                htmlFor="track-phone"
                className="block text-xs font-medium text-stone-700 mb-1"
              >
                Phone Number Used at Checkout
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="track-phone"
                  type="tel"
                  required
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="024 123 4567"
                  className="w-full pl-9 pr-3.5 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-hidden focus:border-stone-900"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full h-11 bg-stone-900 hover:bg-black text-white text-xs font-semibold uppercase tracking-wider rounded-full transition-all"
            >
              Verify &amp; Track Order
            </button>
          </form>

          <div className="text-center">
            <Link
              href="/shop"
              className="text-xs text-stone-500 hover:text-stone-900 underline underline-offset-4"
            >
              Return to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const currentStepIdx = getStepIndex(order.fulfillment_status);
  const isCancelled = order.fulfillment_status === "cancelled";
  const canPayNow =
    !isCancelled &&
    (order.payment_status === "pending" || order.payment_status === "failed");

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-stone-200">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#475438]">
            Order Tracking
          </span>
          <h1 className="mt-1 text-2xl sm:text-3xl font-serif font-medium text-stone-900">
            {order.reference}
          </h1>
          <p className="text-xs text-stone-500 mt-1">
            Placed on {formatDate(order.created_at)} for {order.customer_name}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider ${
              order.payment_status === "paid"
                ? "bg-emerald-100 text-emerald-800"
                : order.payment_status === "failed"
                  ? "bg-red-100 text-red-700"
                  : "bg-amber-100 text-amber-800"
            }`}
          >
            Payment: {order.payment_status}
          </span>
          <span className="px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider bg-stone-100 text-stone-800">
            {order.fulfillment_status.replace(/_/g, " ")}
          </span>
        </div>
      </div>

      {/* Fulfillment Timeline */}
      {isCancelled ? (
        <div className="p-5 rounded-2xl bg-red-50 border border-red-200 flex items-center space-x-3 text-xs text-red-700">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>This order has been cancelled. Contact our concierge if you need assistance.</span>
        </div>
      ) : (
        <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-xs">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-5">
            Fulfillment Progress
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {FULFILLMENT_STEPS.map((step, idx) => {
              const completed = idx <= currentStepIdx;
              return (
                <div key={step.key} className="flex items-center sm:flex-col sm:text-center gap-2">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      completed
                        ? "bg-[#475438] text-white"
                        : "bg-stone-100 text-stone-400"
                    }`}
                  >
                    {completed ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                  </div>
                  <span
                    className={`text-[11px] font-medium ${
                      completed ? "text-stone-900" : "text-stone-400"
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
          {order.is_pre_order && order.estimated_dispatch_date && (
            <div className="mt-5 pt-4 border-t border-stone-100 flex items-center space-x-2 text-xs text-[#964F27]">
              <Clock className="w-4 h-4 shrink-0" />
              <span>
                Pre-order batch estimated dispatch:{" "}
                <strong>{formatDate(order.estimated_dispatch_date)}</strong>
              </span>
            </div>
          )}
        </div>
      )}

      {/* Pending Payment Actions */}
      {canPayNow && (
        <div className="bg-[#FAF8F5] p-6 rounded-2xl border border-[#EBE5DC] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-stone-900">
                Complete Payment ({formatPrice(toNumber(order.total))})
              </h2>
              <p className="text-xs text-stone-600 mt-0.5">
                Your payment is currently {order.payment_status}. Pay online via Paystack or submit a Direct MoMo receipt.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={retryingPaystack}
                onClick={() => void handlePaystackRetry()}
                className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-full bg-stone-900 hover:bg-black text-white text-xs font-semibold uppercase tracking-wider disabled:opacity-50"
              >
                {retryingPaystack ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CreditCard className="w-3.5 h-3.5" />
                )}
                <span>Pay with Paystack</span>
              </button>
              <button
                type="button"
                onClick={() => setShowMoMoForm((v) => !v)}
                className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-full border border-stone-300 bg-white hover:bg-stone-50 text-stone-900 text-xs font-semibold uppercase tracking-wider"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit MoMo Receipt</span>
              </button>
            </div>
          </div>

          {paymentMessage && (
            <p className="text-xs text-emerald-700 font-medium">{paymentMessage}</p>
          )}
          {paymentError && (
            <p className="text-xs text-red-600 font-medium">{paymentError}</p>
          )}

          {showMoMoForm && (
            <form onSubmit={handleMoMoSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <input
                required
                minLength={3}
                type="text"
                value={momoTxRef}
                onChange={(e) => setMomoTxRef(e.target.value)}
                placeholder="MoMo Transaction ID *"
                className="px-3.5 py-2 text-xs bg-white border border-stone-200 rounded-lg focus:outline-hidden focus:border-stone-900"
              />
              <input
                type="tel"
                value={momoSenderPhone}
                onChange={(e) => setMomoSenderPhone(e.target.value)}
                placeholder={order.customer_phone || "Sender Phone"}
                className="px-3.5 py-2 text-xs bg-white border border-stone-200 rounded-lg focus:outline-hidden focus:border-stone-900"
              />
              <button
                type="submit"
                disabled={momoSubmitting}
                className="h-9 bg-[#475438] hover:bg-[#3a452d] text-white text-xs font-semibold uppercase tracking-wider rounded-lg disabled:opacity-50"
              >
                {momoSubmitting ? "Submitting..." : "Submit Receipt"}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Items & Delivery Details */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-7 bg-white p-6 rounded-2xl border border-stone-200 shadow-xs space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Items ({order.items?.length ?? 0})
          </h2>
          <div className="divide-y divide-stone-100">
            {(order.items ?? []).map((item) => (
              <div key={item.id} className="py-3 flex items-center space-x-3 text-xs">
                <div
                  className="relative aspect-[3/4] w-12 overflow-hidden rounded bg-stone-100 shrink-0"
                  style={{ position: "relative" }}
                >
                  <Image
                    src={item.image_url || BRAND_FALLBACK_IMAGE}
                    alt={item.product_name}
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <Link
                    href={`/products/${item.product_slug}`}
                    className="font-medium text-stone-900 hover:underline truncate block"
                  >
                    {item.product_name}
                  </Link>
                  <div className="text-stone-500 text-[11px]">
                    Qty: {item.quantity} • {item.size} • {item.color}
                    {item.is_pre_order ? " • Pre-Order" : ""}
                  </div>
                </div>
                <div className="font-semibold text-stone-900">
                  {formatPrice(toNumber(item.subtotal))}
                </div>
              </div>
            ))}
          </div>
          <div className="pt-4 border-t border-stone-100 space-y-1.5 text-xs text-stone-600">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatPrice(toNumber(order.subtotal))}</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery Fee</span>
              <span>
                {toNumber(order.delivery_fee) === 0
                  ? "FREE"
                  : formatPrice(toNumber(order.delivery_fee))}
              </span>
            </div>
            <div className="flex justify-between text-sm font-bold text-stone-900 pt-2 border-t border-stone-100">
              <span>Total</span>
              <span>{formatPrice(toNumber(order.total))}</span>
            </div>
          </div>
        </div>

        <div className="md:col-span-5 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-xs space-y-3 text-xs text-stone-600">
            <div className="flex items-center space-x-2 text-stone-900 font-semibold uppercase tracking-wider">
              <MapPin className="w-4 h-4 text-[#475438]" />
              <span>Delivery Details</span>
            </div>
            <p className="font-medium text-stone-900">{order.customer_name}</p>
            <p>{order.delivery_address}</p>
            <p>{order.delivery_region}</p>
            {order.digital_address && (
              <p className="font-mono text-[11px] text-stone-500">
                GPS: {order.digital_address}
              </p>
            )}
            {order.delivery_notes && (
              <p className="text-[11px] italic text-stone-500">
                Note: {order.delivery_notes}
              </p>
            )}
          </div>

          {order.status_history && order.status_history.length > 0 && (
            <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-xs space-y-3 text-xs">
              <div className="flex items-center space-x-2 text-stone-900 font-semibold uppercase tracking-wider">
                <Truck className="w-4 h-4 text-[#475438]" />
                <span>Status Updates</span>
              </div>
              <ul className="space-y-2.5">
                {order.status_history.map((entry) => (
                  <li key={entry.id} className="border-l-2 border-stone-200 pl-3">
                    <div className="font-medium text-stone-900 capitalize">
                      {entry.to_status.replace(/_/g, " ")}
                    </div>
                    {entry.notes && (
                      <div className="text-[11px] text-stone-500">{entry.notes}</div>
                    )}
                    <div className="text-[10px] text-stone-400">
                      {formatDate(entry.created_at)}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function OrderTrackingPage() {
  return (
    <Suspense
      fallback={
        <div className="py-24 text-center text-xs text-stone-500">
          Loading order tracking...
        </div>
      }
    >
      <OrderTrackingContent />
    </Suspense>
  );
}
