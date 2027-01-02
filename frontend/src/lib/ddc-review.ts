export type DdcVerificationStatus = "belum_ditinjau" | "terverifikasi";

export interface DdcReviewState {
  kode_ddc: string | null;
  status_ddc: DdcVerificationStatus;
  sumber_kode_ddc: string | null;
  ddc_diverifikasi_pada: Date | null;
}

export type DdcReviewUpdate = Partial<
  Pick<DdcReviewState, "kode_ddc" | "status_ddc" | "sumber_kode_ddc">
>;

export type DdcReviewResolution =
  | { valid: true; state: DdcReviewState }
  | { valid: false; message: string };

export function resolveDdcReview(
  existing: DdcReviewState,
  update: DdcReviewUpdate,
  now = new Date()
): DdcReviewResolution {
  const codeChanged =
    update.kode_ddc !== undefined && update.kode_ddc !== existing.kode_ddc;
  const nextCode =
    update.kode_ddc === undefined ? existing.kode_ddc : update.kode_ddc;
  const nextStatus =
    update.status_ddc ??
    (codeChanged ? "belum_ditinjau" : existing.status_ddc);
  const sourceWasReplaced =
    update.sumber_kode_ddc !== undefined &&
    update.sumber_kode_ddc !== existing.sumber_kode_ddc;
  const nextSource = codeChanged
    ? sourceWasReplaced
      ? update.sumber_kode_ddc ?? null
      : null
    : update.sumber_kode_ddc !== undefined
      ? update.sumber_kode_ddc
      : existing.sumber_kode_ddc;
  const sourceChanged =
    update.sumber_kode_ddc !== undefined &&
    update.sumber_kode_ddc !== existing.sumber_kode_ddc;
  const verificationChanged =
    update.status_ddc !== undefined &&
    update.status_ddc !== existing.status_ddc;

  if (nextStatus === "terverifikasi" && !nextCode) {
    return { valid: false, message: "Kode DDC wajib diisi sebelum diverifikasi." };
  }
  if (nextStatus === "terverifikasi" && !nextSource) {
    return {
      valid: false,
      message: codeChanged
        ? "Sumber baru wajib disertakan saat kode DDC berubah."
        : "Sumber verifikasi DDC wajib diisi.",
    };
  }

  return {
    valid: true,
    state: {
      kode_ddc: nextCode,
      status_ddc: nextStatus,
      sumber_kode_ddc: nextSource,
      ddc_diverifikasi_pada:
        nextStatus !== "terverifikasi"
          ? null
          : verificationChanged || codeChanged || sourceChanged
            ? now
            : existing.ddc_diverifikasi_pada,
    },
  };
}
