"use client";

import { useState } from "react";
import { Badge, Button, Card, DetailList, ErrorNote, Field, Page, PageHeader } from "@/components/ui";
import { findSerial } from "@/lib/endpoints";
import { formatDateTime } from "@/lib/format";
import type { SerialUnit } from "@/lib/types";
import { useAction } from "@/lib/use-submit";

const statusLabel: Record<SerialUnit["status"], string> = {
  IN_STOCK: "In stock",
  SOLD: "Sold",
  REMOVED: "Taken out of stock",
};

export function Imei() {
  const [unit, setUnit] = useState<SerialUnit | null>(null);
  const { busy, error, act } = useAction();

  async function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setUnit(null);
    await act(async () => {
      setUnit(await findSerial(String(new FormData(event.currentTarget).get("imei"))));
    });
  }

  return (
    <Page width="form">
      <PageHeader title="Find an IMEI" description="See when a phone was sold, to whom, and if it's under warranty." />
      <form onSubmit={search} className="mb-5 flex items-end gap-2">
        <Field label="IMEI or serial number" name="imei" required autoFocus autoComplete="off" className="flex-1" />
        <Button type="submit" variant="primary" className="h-11" busy={busy}>
          Search
        </Button>
      </form>
      <ErrorNote>{error}</ErrorNote>
      {unit ? (
        <Card
          title={unit.productName}
          action={<Badge tone={unit.status === "IN_STOCK" ? "go" : "neutral"}>{statusLabel[unit.status]}</Badge>}
        >
          <DetailList
            className="px-5 pb-4"
            rows={[
              ["IMEI", unit.serial],
              ["Branch", unit.branchName ?? "–"],
              ["Sale", unit.saleId ? `#${unit.saleId}, ${formatDateTime(unit.saleDate!)}` : "–"],
              ["Customer", unit.customerName ?? "–"],
              [
                "Warranty",
                unit.warrantyUntil ? (
                  <Badge
                    key="warranty"
                    tone={unit.underWarranty ? "go" : "stop"}
                  >{`${unit.underWarranty ? "Until" : "Ended"} ${unit.warrantyUntil}`}</Badge>
                ) : (
                  "None"
                ),
              ],
            ]}
          />
        </Card>
      ) : null}
    </Page>
  );
}
