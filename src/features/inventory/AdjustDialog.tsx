"use client";

import { useState } from "react";
import { ADJUST_REASONS, inventoryApi, type InventoryRow } from "@/lib/contracts";
import { useMutation } from "@/lib/hooks/useQuery";
import { Button, Select } from "@/components/ui/primitives";
import { Dialog } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";

export function AdjustDialog({ row, onClose }: { row: InventoryRow; onClose: () => void }) {
  const toast = useToast();
  const [mode, setMode] = useState<"add" | "remove">("add");
  const [amount, setAmount] = useState(10);
  const [reason, setReason] = useState<string>(ADJUST_REASONS[0]);
  const adjust = useMutation(inventoryApi.adjust);
  const delta = mode === "add" ? amount : -amount;
  const nextOnHand = row.onHand + delta;
  const invalid = amount <= 0 || nextOnHand < row.committed;

  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      title="Adjust inventory"
      description={`${row.productTitle} · ${row.variantTitle} · ${row.locationName}`}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={invalid}
            loading={adjust.pending}
            onClick={async () => {
              try {
                await adjust.mutate({ variantId: row.variantId, locationId: row.locationId, delta, reason });
                toast.show({ tone: "success", message: `${row.sku} at ${row.locationName}: ${row.onHand} → ${nextOnHand} on hand` });
                onClose();
              } catch {
                /* shown inline */
              }
            }}
          >
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2 rounded-md bg-surface-alt p-3 text-center text-sm">
          <div>
            <div className="text-xs text-slate">On hand</div>
            <div className="font-medium tabular-nums">{row.onHand}</div>
          </div>
          <div>
            <div className="text-xs text-slate">Committed</div>
            <div className="font-medium tabular-nums">{row.committed}</div>
          </div>
          <div>
            <div className="text-xs text-slate">Available</div>
            <div className="font-medium tabular-nums">{row.available}</div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Select label="Change" value={mode} onChange={setMode} options={[{ value: "add", label: "Add units" }, { value: "remove", label: "Remove units" }]} />
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Quantity</span>
            <input type="number" min={1} value={amount} onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))} className="h-10 w-full rounded-md border border-line px-3 text-sm tabular-nums focus:border-primary focus:outline-none" />
          </label>
        </div>
        <Select label="Reason" value={reason} onChange={setReason} options={ADJUST_REASONS.map((r) => ({ value: r, label: r }))} />
        <p className={invalid && amount > 0 ? "text-sm text-danger" : "text-sm text-slate"}>
          {invalid && amount > 0
            ? `On hand can't go below the ${row.committed} units committed to open orders.`
            : `New on hand: ${nextOnHand} · available: ${nextOnHand - row.committed}`}
        </p>
        {adjust.error && <p className="text-sm text-danger">{adjust.error.message}</p>}
      </div>
    </Dialog>
  );
}
