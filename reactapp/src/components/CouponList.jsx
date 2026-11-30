import React, { useCallback, useEffect, useState } from "react";
import {
  Ticket,
  Plus,
  Pencil,
  Trash2,
  AlertCircle,
  CheckCircle,
  RefreshCw,
  X,
} from "lucide-react";
import { fetchCoupons, createCoupon, updateCoupon, deleteCoupon } from "../utils/api";
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Panel,
  SectionHeader,
  Spinner,
} from "../design/primitives";
import { cn } from "../design/lib/cn";

const emptyForm = {
  code: "",
  discountType: "PERCENTAGE",
  discountValue: "",
  minOrderAmount: "",
  maxDiscount: "",
  usageLimit: "",
  expiryDate: "",
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);

const formatExpiry = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "No expiry";

const selectClass =
  "w-full rounded-field border border-white/10 bg-surface-inset/80 px-3 py-2.5 text-body " +
  "text-ink transition-colors focus:border-accent-soft focus:outline-none focus:ring-2 focus:ring-accent-soft/30";

/**
 * Phase 13B/13D — admin coupon management.
 * Lists, creates, edits and deletes coupons. The backend remains the authority:
 * this form only pre-checks obvious mistakes, and usage counters are never sent.
 */
const CouponList = () => {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [form, setForm] = useState(emptyForm);
  // null = create mode; otherwise the id of the coupon being edited.
  const [editingId, setEditingId] = useState(null);

  const loadCoupons = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const res = await fetchCoupons();
      setCoupons(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("loadCoupons error", err);
      setError(err.response?.data?.message || "Failed to load coupons. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  useEffect(() => {
    if (!success) return undefined;
    const timer = setTimeout(() => setSuccess(""), 4000);
    return () => clearTimeout(timer);
  }, [success]);

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const validate = () => {
    const errors = {};
    if (!form.code.trim()) {
      errors.code = "Coupon code is required";
    } else if (!/^[A-Za-z0-9_-]+$/.test(form.code.trim())) {
      errors.code = "Use letters, digits, dashes or underscores only";
    }

    const value = Number(form.discountValue);
    if (!form.discountValue || Number.isNaN(value) || value <= 0) {
      errors.discountValue = "Discount value must be greater than 0";
    } else if (form.discountType === "PERCENTAGE" && value > 100) {
      errors.discountValue = "Percentage discount cannot exceed 100";
    }

    if (form.minOrderAmount !== "" && Number(form.minOrderAmount) < 0) {
      errors.minOrderAmount = "Minimum order amount cannot be negative";
    }
    if (form.discountType === "PERCENTAGE" && form.maxDiscount !== "" && Number(form.maxDiscount) < 0) {
      errors.maxDiscount = "Maximum discount cannot be negative";
    }
    if (form.usageLimit !== "" && Number(form.usageLimit) < 0) {
      errors.usageLimit = "Usage limit cannot be negative";
    }
    if (form.expiryDate && new Date(form.expiryDate) <= new Date()) {
      errors.expiryDate = "Expiry date must be in the future";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setFieldErrors({});
  };

  // Load a coupon into the form. usedCount/active are shown in the table but are
  // never edited or submitted — the backend preserves them.
  const startEdit = (coupon) => {
    setError("");
    setSuccess("");
    setFieldErrors({});
    setEditingId(coupon.id);
    setForm({
      code: coupon.code || "",
      discountType: coupon.discountType || "PERCENTAGE",
      discountValue: String(coupon.discountValue ?? ""),
      minOrderAmount: coupon.minOrderAmount ? String(coupon.minOrderAmount) : "",
      maxDiscount: coupon.maxDiscount ? String(coupon.maxDiscount) : "",
      usageLimit: coupon.usageLimit ? String(coupon.usageLimit) : "",
      expiryDate: coupon.expiryDate ? String(coupon.expiryDate).slice(0, 10) : "",
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!validate()) return;

    const payload = {
      code: form.code.trim(),
      discountType: form.discountType,
      discountValue: Number(form.discountValue),
      minOrderAmount: form.minOrderAmount === "" ? 0 : Number(form.minOrderAmount),
      maxDiscount:
        form.discountType === "PERCENTAGE" && form.maxDiscount !== ""
          ? Number(form.maxDiscount)
          : 0,
      usageLimit: form.usageLimit === "" ? 0 : Number(form.usageLimit),
    };
    // The backend field is a LocalDateTime; send the end of the chosen day.
    if (form.expiryDate) {
      payload.expiryDate = `${form.expiryDate}T23:59:59`;
    }

    try {
      setSaving(true);
      const res = editingId
        ? await updateCoupon(editingId, payload)
        : await createCoupon(payload);
      const savedCode = res.data?.code || payload.code.toUpperCase();
      setSuccess(
        editingId
          ? `Coupon ${savedCode} updated successfully`
          : `Coupon ${savedCode} created successfully`
      );
      resetForm();
      await loadCoupons();
    } catch (err) {
      console.error(editingId ? "updateCoupon error" : "createCoupon error", err);
      const data = err.response?.data;
      if (data?.errors) setFieldErrors(data.errors);
      setError(
        data?.message ||
          (editingId
            ? "Failed to update coupon. Please try again."
            : "Failed to create coupon. Please try again.")
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (coupon) => {
    if (!window.confirm(`Delete coupon "${coupon.code}"?`)) return;
    try {
      setError("");
      await deleteCoupon(coupon.id);
      setSuccess(`Coupon ${coupon.code} deleted`);
      await loadCoupons();
    } catch (err) {
      console.error("deleteCoupon error", err);
      setError(err.response?.data?.message || "Failed to delete coupon. Please try again.");
    }
  };

  const thClass =
    "whitespace-nowrap px-4 py-3 text-left text-caption font-semibold uppercase tracking-wide text-ink-subtle";

  return (
    <div className="space-y-6">
      <SectionHeader
        level={1}
        eyebrow="Promotions"
        title="Coupons"
        description="Create and retire discount codes used at checkout."
        actions={
          <Button variant="secondary" size="sm" onClick={loadCoupons} disabled={loading}>
            <RefreshCw
              className={cn("h-4 w-4", loading && "animate-spin motion-reduce:animate-none")}
              aria-hidden="true"
            />
            Refresh
          </Button>
        }
      />

      {success && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-card border border-state-success/30 bg-state-success/10 px-4 py-3 text-state-success"
        >
          <CheckCircle size={20} aria-hidden="true" />
          <span className="text-label font-medium">{success}</span>
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-card border border-state-danger/30 bg-state-danger/10 px-4 py-3 text-state-danger"
        >
          <AlertCircle size={20} aria-hidden="true" />
          <span className="text-label font-medium">{error}</span>
        </div>
      )}

      {/* Create form */}
      <Panel>
        <form onSubmit={handleSubmit} className="space-y-4">
          <h2 className="flex items-center gap-2 text-h3 font-semibold text-ink">
            {editingId ? (
              <Pencil size={18} className="text-accent-soft" aria-hidden="true" />
            ) : (
              <Plus size={18} className="text-accent-soft" aria-hidden="true" />
            )}
            {editingId ? `Edit coupon ${form.code}` : "New coupon"}
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Input
              id="coupon-code"
              label="Code"
              value={form.code}
              onChange={(e) => setField("code", e.target.value)}
              placeholder="SAVE10"
              error={fieldErrors.code}
            />

            <label className="block">
              <span className="mb-1.5 block text-label font-medium text-ink-muted">
                Discount type
              </span>
              <select
                id="coupon-type"
                value={form.discountType}
                onChange={(e) => setField("discountType", e.target.value)}
                className={selectClass}
              >
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FIXED">Fixed amount</option>
              </select>
            </label>

            <Input
              id="coupon-value"
              label="Discount value"
              type="number"
              min="0"
              step="0.01"
              value={form.discountValue}
              onChange={(e) => setField("discountValue", e.target.value)}
              error={fieldErrors.discountValue}
            />

            <Input
              id="coupon-min-order"
              label="Minimum order amount"
              type="number"
              min="0"
              step="0.01"
              value={form.minOrderAmount}
              onChange={(e) => setField("minOrderAmount", e.target.value)}
              placeholder="0"
              error={fieldErrors.minOrderAmount}
            />

            {form.discountType === "PERCENTAGE" && (
              <Input
                id="coupon-max-discount"
                label="Maximum discount (0 = no cap)"
                type="number"
                min="0"
                step="0.01"
                value={form.maxDiscount}
                onChange={(e) => setField("maxDiscount", e.target.value)}
                placeholder="0"
                error={fieldErrors.maxDiscount}
              />
            )}

            <Input
              id="coupon-usage-limit"
              label="Usage limit (0 = unlimited)"
              type="number"
              min="0"
              value={form.usageLimit}
              onChange={(e) => setField("usageLimit", e.target.value)}
              placeholder="0"
              error={fieldErrors.usageLimit}
            />

            <Input
              id="coupon-expiry"
              label="Expiry date (optional)"
              type="date"
              value={form.expiryDate}
              onChange={(e) => setField("expiryDate", e.target.value)}
              error={fieldErrors.expiryDate}
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            {editingId && (
              <Button type="button" variant="secondary" onClick={resetForm} disabled={saving}>
                <X size={16} aria-hidden="true" />
                Cancel edit
              </Button>
            )}
            <Button type="submit" disabled={saving} loading={saving}>
              {editingId ? (
                <Pencil size={16} aria-hidden="true" />
              ) : (
                <Plus size={16} aria-hidden="true" />
              )}
              {saving ? "Saving..." : editingId ? "Save changes" : "Create coupon"}
            </Button>
          </div>
        </form>
      </Panel>

      {/* Coupon table */}
      <Panel padded={false} bodyClassName="p-0" title={`Coupons (${coupons.length})`}>
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Spinner label="Loading coupons" />
          </div>
        ) : coupons.length === 0 ? (
          <div className="px-5 py-4">
            <EmptyState icon={Ticket} title="No coupons yet." compact />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] border-collapse">
              <thead>
                <tr className="border-y border-white/[0.06] bg-surface-inset/60">
                  <th scope="col" className={thClass}>Code</th>
                  <th scope="col" className={thClass}>Discount</th>
                  <th scope="col" className={thClass}>Min order</th>
                  <th scope="col" className={thClass}>Usage</th>
                  <th scope="col" className={thClass}>Expiry</th>
                  <th scope="col" className={cn(thClass, "text-right")}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {coupons.map((coupon) => (
                  <tr key={coupon.id} className="transition-colors hover:bg-white/[0.03]">
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="font-mono text-label font-semibold text-ink">
                        {coupon.code}
                      </span>
                      {coupon.active === false && (
                        <span className="ml-2">
                          <Badge tone="neutral">inactive</Badge>
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-label text-ink">
                      {coupon.discountType === "PERCENTAGE"
                        ? `${coupon.discountValue}%${coupon.maxDiscount > 0 ? ` (max ${formatCurrency(coupon.maxDiscount)})` : ""}`
                        : formatCurrency(coupon.discountValue)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-label text-ink-muted">
                      {formatCurrency(coupon.minOrderAmount)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-label text-ink-muted">
                      {coupon.usageLimit > 0
                        ? `${coupon.usedCount} / ${coupon.usageLimit}`
                        : `${coupon.usedCount} / ∞`}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-label text-ink-muted">
                      {formatExpiry(coupon.expiryDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => startEdit(coupon)}
                          aria-label={`Edit coupon ${coupon.code}`}
                        >
                          <Pencil size={14} aria-hidden="true" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => handleDelete(coupon)}
                          aria-label={`Delete coupon ${coupon.code}`}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
};

export default CouponList;
