"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  MessageSquare,
  ArrowRight,
  Package,
  Clock,
  Loader2,
} from "lucide-react";
import { formatPrice } from "../../../../lib/utils";
import { useStorefrontConfig } from "../../../../lib/store/storefrontConfig";
import { fetchOrderByReference, type ApiSchemas } from "../../../../lib/api";

function toNumber(value: string | number | null | undefined): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function SuccessContent() {
  const searchParams = useSearchParams();
  const referenceParam =
    searchParams.get("reference") || searchParams.get("order") || "";
  const methodParam = searchParams.get("method") || "";

  const { sections } = useStorefrontConfig();
  const whatsappNumber = (
    sections.policies.whatsappNumber || "233240000000"
  ).replace(/[^0-9]/g, "");

  const [order, setOrder] = useState<ApiSchemas["OrderResponse"] | null>(null);
  const [loading, setLoading] = useState(Boolean(referenceParam));

  useEffect(() => {
    if (!referenceParam) return;
    let active = true;
    void fetchOrderByReference(referenceParam)
      .then((data) => {
        if (active) setOrder(data);
      })
      .catch(() => {
        // Gracefully fall back to query param display
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [referenceParam]);

  const orderId = order?.reference || referenceParam || "CYN-ORDER";
  const customerName = order?.customer_name || "Valued Customer";
  const total = order ? formatPrice(toNumber(order.total)) : "—";
  const isPendingVerification =
    methodParam === "direct_momo" || order?.payment_status === "pending";

  const whatsappMessage = encodeURIComponent(
    `Hello Cyn's Hub! I just placed order #${orderId} for ${customerName}. Could you please confirm my delivery timeline?`
  );

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:py-24 text-center">
      {/* Success Badge */}
      <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-6">
        {isPendingVerification ? (
          <Clock className="w-9 h-9 text-amber-600" />
        ) : (
          <CheckCircle2 className="w-10 h-10" />
        )}
      </div>

      <span className="text-xs uppercase tracking-[0.2em] font-bold text-[#475438]">
        {isPendingVerification ? "Order Received — Pending Verification" : "Order Confirmed"}
      </span>
      <h1 className="mt-2 text-3xl sm:text-4xl font-serif text-stone-900 font-medium">
        Thank You, {customerName}!
      </h1>

      <p className="mt-3 text-xs sm:text-sm text-stone-600 max-w-md mx-auto leading-relaxed">
        {isPendingVerification
          ? "We have received your order and payment details. Our team will verify your transfer shortly and send an SMS confirmation."
          : "We have received your order and our styling concierge is preparing your items. A confirmation SMS with your tracking link has been sent."}
      </p>

      {/* Order Info Card */}
      <div className="mt-8 p-6 rounded-2xl bg-white border border-stone-200 text-left shadow-xs space-y-4">
        {loading ? (
          <div className="flex items-center justify-center py-6 text-xs text-stone-400 space-x-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading order summary...</span>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <span className="text-[11px] text-stone-400 block uppercase tracking-wider font-semibold">
                  Order Reference
                </span>
                <span className="text-sm font-mono font-bold text-stone-900">
                  {orderId}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-stone-400 block uppercase tracking-wider font-semibold">
                  Total Amount
                </span>
                <span className="text-sm font-bold text-stone-900">{total}</span>
              </div>
            </div>

            <div className="flex items-start space-x-3 text-xs text-stone-600">
              <Package className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-stone-900 block font-medium">
                  Fulfillment &amp; Delivery:
                </strong>
                <span>
                  Orders within Greater Accra arrive within 24–48 hours. Regional orders dispatch via
                  our priority bus/courier network. Pre-order pieces follow batch schedules.
                </span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* CTAs */}
      <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
        {referenceParam && (
          <Link
            href={`/orders/${encodeURIComponent(orderId)}`}
            className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-6 py-3.5 rounded-full border border-stone-300 bg-white hover:bg-stone-50 text-stone-900 text-xs font-semibold uppercase tracking-wider transition-all"
          >
            <Package className="w-4 h-4" />
            <span>Track Your Order</span>
          </Link>
        )}

        <a
          href={`https://wa.me/${whatsappNumber}?text=${whatsappMessage}`}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-6 py-3.5 rounded-full bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-semibold uppercase tracking-wider shadow-sm transition-all"
        >
          <MessageSquare className="w-4 h-4" />
          <span>Chat on WhatsApp</span>
        </a>

        <Link
          href="/shop"
          className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-6 py-3.5 rounded-full bg-stone-900 hover:bg-black text-white text-xs font-semibold uppercase tracking-wider transition-all"
        >
          <span>Continue Shopping</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}

export default function OrderSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="py-24 text-center text-xs text-stone-500">
          Loading order details...
        </div>
      }
    >
      <SuccessContent />
    </Suspense>
  );
}
