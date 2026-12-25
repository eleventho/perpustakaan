export type JabatanWarga = "siswa" | "guru" | "staf";

export function labelJabatanWarga(jabatan: JabatanWarga): string {
  switch (jabatan) {
    case "siswa":
      return "Siswa";
    case "guru":
      return "Guru";
    case "staf":
      return "Staf";
  }
}

export function keteranganWarga(data: {
  jabatan: JabatanWarga;
  kelas: string;
  jurusan: string;
}): string {
  return data.jabatan === "siswa"
    ? `${data.kelas} - ${data.jurusan}`
    : labelJabatanWarga(data.jabatan);
}
