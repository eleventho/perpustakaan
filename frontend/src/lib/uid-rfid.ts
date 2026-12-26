const POLA_UID_RFID = /^(?:[0-9a-f]{2}[\s:-]?){3,9}[0-9a-f]{2}$/i;

export function normalisasi_uid_rfid(nilai: string): string | null {
  const uid = nilai.trim();
  if (!POLA_UID_RFID.test(uid)) return null;

  return uid.replace(/[\s:-]/g, "").toUpperCase();
}
