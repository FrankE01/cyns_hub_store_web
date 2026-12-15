"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { useCart } from "../../../../lib/store/cart";
import { getApiErrorMessage, verifyPaystackPayment } from "../../../../lib/api";

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { clearCart } = useCart();

  const reference = searchParams.get("reference") || searchParams.get("trxref") || "";

  const [status, setStatus] = useState<"verifying" | "error">(() =>
    reference ? "verifying" : "error"
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(() =>
    reference ? null : "Missing payment reference in callback URL."
  );
  const [orderRef, setOrderRef] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!reference) return;
    let active = true;

    void verifyPaystackPayment(reference)
      .then((payment) => {
        if (!active) return;
        const resolvedOrderRef = payment.order_reference || reference;
        setOrderRef(resolvedOrderRef);

        if (payment.payment_status === "paid") {
          clearCart();
          router.replace(
            `/checkout/success?reference=${encodeURIComponent(resolvedOrderRef)}`
          );
          return;
        }

        setStatus("error");
        setErrorMessage(
          payment.payment_status === "pending"
            ? "Your payment is still pending confirmation from Paystack. Please retry in a moment."
            : "Payment was not completed. You can retry verification or check your order status."
        );
      })
      .catch((err) => {
        if (!active) return;
        setStatus("error");
        setErrorMessage(
          getApiErrorMessage(err, "Unable to verify your Paystack transaction.")
        );
      });

    return () => {
      active = false;
    };
  }, [reference, attempt, clearCart, router]);

  const handleRetry = () => {
    if (!reference) return;
    setStatus("verifying");
    setErrorMessage(null);
    setAttempt((prev) => prev + 1);
  };

  if (status === "verifying") {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center space-y-4">
        <Loader2 className="w-10 h-10 text-stone-900 animate-spin mx-auto" />
        <h1 className="text-2xl font-serif font-medium text-stone-900">
          Verifying Your Payment...
        </h1>
        <p className="text-xs sm:text-sm text-stone-500">
          Please wait while we confirm your transaction with Paystack. Do not close this page.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center space-y-6">
      <div className="w-14 h-14 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
        <AlertCircle className="w-8 h-8" />
      </div>
      <div>
        <h1 className="text-2xl font-serif font-medium text-stone-900">
          Payment Verification Incomplete
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-stone-600 leading-relaxed">
          {errorMessage}
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={handleRetry}
          className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-6 py-3 rounded-full bg-stone-900 hover:bg-black text-white text-xs font-semibold uppercase tracking-wider transition-all"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Retry Verification</span>
        </button>

        {orderRef ? (
          <Link
            href={`/orders/${encodeURIComponent(orderRef)}`}
            className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-full border border-stone-300 text-stone-800 hover:bg-stone-50 text-xs font-semibold uppercase tracking-wider transition-all"
          >
            Track Order
          </Link>
        ) : (
          <Link
            href="/checkout"
            className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 rounded-full border border-stone-300 text-stone-800 hover:bg-stone-50 text-xs font-semibold uppercase tracking-wider transition-all"
          >
            Return to Checkout
          </Link>
        )}
      </div>
    </div>
  );
}

export default function PaystackCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="py-24 text-center text-xs text-stone-500">
          Verifying payment...
        </div>
      }
    >
      <CallbackContent />
    </Suspense>
  );
}
