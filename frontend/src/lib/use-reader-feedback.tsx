"use client";

import * as React from "react";
import { DialogDetailBaris } from "@/components/admin/dialog-detail-baris";
import type { DetailBarisField } from "@/components/admin/dialog-detail-baris";
import { useToast } from "@/components/ui/toast";

export interface ReaderResultDetail {
  title: string;
  reader: "RFID" | "QR Code";
  value: string;
  status: string;
  detail: string;
}

export function useReaderFeedback() {
  const { toast } = useToast();
  const [detail, setDetail] = React.useState<ReaderResultDetail | null>(null);

  const report = React.useCallback(
    (
      message: string,
      variant: "success" | "warning" | "error" | "info",
      readerDetail?: ReaderResultDetail
    ) => {
      toast({
        message,
        variant,
        action: readerDetail
          ? {
              label: "Detail",
              onClick: () => setDetail(readerDetail),
            }
          : undefined,
      });
    },
    [toast]
  );

  const fields: DetailBarisField[] = detail
    ? [
        { label: "Pembaca", value: detail.reader },
        { label: "Nilai terbaca", value: detail.value },
        { label: "Status", value: detail.status },
        { label: "Keterangan", value: detail.detail },
      ]
    : [];

  const dialog = (
    <DialogDetailBaris
      open={detail !== null}
      onOpenChange={(open) => {
        if (!open) setDetail(null);
      }}
      title={detail?.title ?? "Detail hasil reader"}
      fields={fields}
    />
  );

  return { report, dialog };
}
