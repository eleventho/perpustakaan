const KODE_DDC_PATTERN = /^\d{3}(?:\.\d{1,12})?$/;

export const DDC_CLASSES = [
  { value: "0", label: "000 Ilmu komputer, informasi & karya umum" },
  { value: "1", label: "100 Filsafat & psikologi" },
  { value: "2", label: "200 Agama" },
  { value: "3", label: "300 Ilmu sosial" },
  { value: "4", label: "400 Bahasa" },
  { value: "5", label: "500 Sains" },
  { value: "6", label: "600 Teknologi" },
  { value: "7", label: "700 Seni & rekreasi" },
  { value: "8", label: "800 Kesusastraan" },
  { value: "9", label: "900 Sejarah & geografi" },
] as const;

export function getDdcClassLabel(code?: string | null): string | undefined {
  if (!code || !isValidDdcCode(code)) return undefined;
  const classCode = code[0];
  return DDC_CLASSES.find((ddcClass) => ddcClass.value === classCode)?.label;
}

export type DdcFilterResult =
  | {
      valid: true;
      kelasDdc?: string;
      kodeDdc?: string;
    }
  | {
      valid: false;
      message: string;
    };

export function isValidDdcCode(value: string): boolean {
  return KODE_DDC_PATTERN.test(value);
}

export function parseDdcFilters(
  kelasValue?: string | null,
  kodeValue?: string | null
): DdcFilterResult {
  const kelasDdc = kelasValue?.trim() ?? "";
  const kodeDdc = kodeValue?.trim() ?? "";

  if (kelasDdc && !/^[0-9]$/.test(kelasDdc)) {
    return { valid: false, message: "Pilih kelas DDC dari angka 0 sampai 9." };
  }

  if (kodeDdc && !isValidDdcCode(kodeDdc)) {
    return {
      valid: false,
      message: "Kode DDC harus berupa angka tiga digit, dengan desimal opsional.",
    };
  }

  if (kelasDdc && kodeDdc && !kodeDdc.startsWith(kelasDdc)) {
    return {
      valid: false,
      message: "Kode DDC tidak sesuai dengan kelas yang dipilih.",
    };
  }

  return {
    valid: true,
    ...(kelasDdc ? { kelasDdc } : {}),
    ...(kodeDdc ? { kodeDdc } : {}),
  };
}
