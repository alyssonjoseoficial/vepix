"use client";

import { useState } from "react";
import { updateCustomOrderStatus, type CustomOrderStatusType } from "@/lib/actions/custom-orders";

const STATUS_OPTIONS: { value: CustomOrderStatusType; label: string }[] = [
  { value: "NEW", label: "Nova (Aguard. Orçamento)" },
  { value: "QUOTED", label: "Orçamento Enviado" },
  { value: "PAID", label: "Paga" },
  { value: "IN_PROGRESS", label: "Em Produção" },
  { value: "COMPLETED", label: "Concluída" },
  { value: "CANCELED", label: "Cancelada" },
];

export function CustomOrderStatusSelect({
  requestId,
  initialStatus,
}: {
  requestId: string;
  initialStatus: CustomOrderStatusType;
}) {
  const [status, setStatus] = useState<CustomOrderStatusType>(initialStatus);
  const [saving, setSaving] = useState(false);

  async function handleChange(nextStatus: CustomOrderStatusType) {
    setStatus(nextStatus);
    setSaving(true);
    await updateCustomOrderStatus(requestId, nextStatus);
    setSaving(false);
  }

  return (
    <select
      value={status}
      disabled={saving}
      onChange={(e) => handleChange(e.target.value as CustomOrderStatusType)}
      className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none disabled:opacity-60"
    >
      {STATUS_OPTIONS.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
