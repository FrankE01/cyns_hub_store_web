"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  XCircle,
} from "lucide-react";
import {
  adminListPayments,
  adminRejectPayment,
  adminVerifyPayment,
  getApiErrorMessage,
  type ApiSchemas,
} from "../../../../lib/api";
import { formatPrice } from "../../../../lib/utils";

function toNumber(value: string | number | null | undefined): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<ApiSchemas["PaymentResponse"][]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | ApiSchemas["PaymentStatus"]>("pending");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);

  // Reject modal state
  const [rejectTarget, setRejectTarget] = useState<ApiSchemas["PaymentResponse"] | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  useEffect(() => {
    let active = true;
    void adminListPayments({
      status: statusFilter === "all" ? undefined : statusFilter,
      page_size: 50,
    })
      .then((res) => {
        if (!active) return;
        setPayments(res.items);
        setErrorMessage(null);
      })
      .catch((err) => {
        if (active) setErrorMessage(getApiErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  const handleVerify = async (payment: ApiSchemas["PaymentResponse"]) => {
    setActionId(payment.id);
    setErrorMessage(null);
    try {
      const updated = await adminVerifyPayment(payment.id);
      setPayments((prev) =>
        prev.map((p) => (p.id === payment.id ? updated : p))
      );
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err, "Failed to verify payment."));
    } finally {
      setActionId(null);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || rejectReason.trim().length < 3) return;
    setActionId(rejectTarget.id);
    setErrorMessage(null);
    try {
      const updated = await adminRejectPayment(
        rejectTarget.id,
        rejectReason.trim()
      );
      setPayments((prev) =>
        prev.map((p) => (p.id === rejectTarget.id ? updated : p))
      );
      setRejectTarget(null);
      setRejectReason("");
    } catch (err) {
      setErrorMessage(getApiErrorMessage(err, "Failed to reject payment."));
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#EBE5DC]">
        <div>
          <span className="text-xs uppercase font-semibold tracking-[0.2em] text-[#475438]">
            Reconciliation
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-stone-900 mt-1">
            Payments &amp; MoMo Verification
          </h1>
          <p className="text-xs text-stone-500 mt-1">
            Review Paystack transactions and verify or reject customer Direct Mobile Money receipts.
          </p>
        </div>

        <div className="flex items-center space-x-1 bg-stone-100 p-1 rounded-lg self-start sm:self-auto">
          {(["pending", "paid", "failed", "all"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setLoading(true);
                setStatusFilter(tab);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                statusFilter === tab
                  ? "bg-white text-stone-900 shadow-2xs"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start space-x-2 text-xs text-red-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="bg-white rounded-xl border border-[#EBE5DC] shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-stone-400 flex items-center justify-center space-x-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading payments...</span>
          </div>
        ) : payments.length === 0 ? (
          <div className="py-16 text-center text-xs text-stone-500 space-y-2">
            <CreditCard className="w-8 h-8 text-stone-300 mx-auto" />
            <p>No {statusFilter === "all" ? "" : statusFilter} payments found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F5] border-b border-[#EBE5DC] text-[11px] uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3">Order Ref</th>
                  <th className="px-4 py-3">Provider / Method</th>
                  <th className="px-4 py-3">Transaction Ref</th>
                  <th className="px-4 py-3">Sender Phone</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {payments.map((payment) => {
                  const isPending = payment.payment_status === "pending";
                  const busy = actionId === payment.id;
                  return (
                    <tr key={payment.id} className="hover:bg-stone-50/50">
                      <td className="px-4 py-3 font-mono font-semibold text-stone-900">
                        {payment.order_reference || payment.order_id.slice(0, 8)}
                      </td>
                      <td className="px-4 py-3 text-stone-700">
                        <div className="font-medium">{payment.provider}</div>
                        <div className="text-[11px] text-stone-400">
                          {payment.payment_method.replace(/_/g, " ")}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-stone-700">
                        {payment.provider_reference || "—"}
                      </td>
                      <td className="px-4 py-3 text-stone-600">
                        {payment.customer_phone || "—"}
                      </td>
                      <td className="px-4 py-3 font-semibold text-stone-900">
                        {formatPrice(toNumber(payment.amount))}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                            payment.payment_status === "paid"
                              ? "bg-emerald-100 text-emerald-800"
                              : payment.payment_status === "failed"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {payment.payment_status === "paid" ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : payment.payment_status === "failed" ? (
                            <XCircle className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          <span>{payment.payment_status}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {isPending ? (
                          <div className="inline-flex items-center space-x-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleVerify(payment)}
                              className="px-3 py-1.5 rounded-lg bg-[#475438] hover:bg-[#3a452d] text-white text-[11px] font-semibold disabled:opacity-50"
                            >
                              {busy ? "..." : "Verify"}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setRejectTarget(payment);
                                setRejectReason("");
                              }}
                              className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-[11px] font-semibold disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-stone-400">
                            {payment.notes || "—"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-stone-200 max-w-md w-full p-6 space-y-4 shadow-xl">
            <h2 className="font-serif text-lg font-medium text-stone-900">
              Reject Payment Claim
            </h2>
            <p className="text-xs text-stone-600">
              Provide a reason for rejecting payment reference{" "}
              <strong className="font-mono">{rejectTarget.provider_reference}</strong>.
            </p>
            <form onSubmit={handleRejectSubmit} className="space-y-4">
              <textarea
                required
                minLength={3}
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Transaction ID not found in merchant MoMo statement"
                className="w-full px-3.5 py-2 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-hidden focus:border-stone-900"
              />
              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="px-4 py-2 rounded-lg border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionId === rejectTarget.id}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  Confirm Reject
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
