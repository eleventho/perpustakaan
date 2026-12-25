import { expect, test } from "@playwright/test";

const pengguna = {
  id: "user-1",
  nomor_induk: "TEST-1",
  nama_lengkap: "Pengguna Tes",
  email: null,
  kelas_atau_jabatan: "Siswa",
  peran: ["warga"],
  is_admin_master: false,
  status_blokir: "normal",
  wajib_ganti_password: false,
  denda_aktif: 0,
  reservasi_aktif: null,
  pinjaman_aktif: null,
};

function dataBuku(tersedia: number) {
  return {
    data: {
      id: "buku-1",
      judul: "Buku Tes",
      penulis: "Penulis Tes",
      penerbit: "Penerbit",
      tahun: 2026,
      isbn: "ISBN-TEST",
      nomor_panggil: "A1",
      sinopsis: "Sinopsis tes",
      kategori_id: "cat-1",
      kategori_nama: "Kategori",
      kategori_slug: "kategori",
      cover_url: null,
      total_eksemplar: 1,
      eksemplar_tersedia: tersedia,
      eksemplar_direservasi: 0,
      jumlah_antrean: 0,
      maks_antrean: 3,
      rating_rata: 0,
      jumlah_ulasan: 0,
      is_favorit: false,
      posisi_antrean_user: null,
      eksemplar: [
        {
          id: "copy-1",
          kode_barcode: "BK-0001",
          lokasi_rak: "Rak A1",
          status: tersedia > 0 ? "tersedia" : "dipinjam",
        },
      ],
      ulasan: [],
    },
  };
}

test("menampilkan status proses dan hasil sebelum data detail selesai dimuat ulang", async ({ page }) => {
  let jenisAksi: "pengajuan" | "antre" = "pengajuan";
  let jumlahDetailRequest = 0;
  let selesaikanMuatUlang: (() => void) | undefined;
  const muatUlangDitahan = new Promise<void>((resolve) => {
    selesaikanMuatUlang = resolve;
  });
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.route("**/api/v1/auth/sesi", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ pengguna }),
    })
  );
  await page.route("**/api/v1/katalog", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: [] }),
    })
  );
  await page.route("**/api/v1/buku/buku-1", async (route) => {
    jumlahDetailRequest += 1;
    if (jenisAksi === "pengajuan" && jumlahDetailRequest > 1) {
      await muatUlangDitahan;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(dataBuku(jenisAksi === "pengajuan" ? 1 : 0)),
    });
  });
  await page.route("**/api/v1/reservasi/pengajuan", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ data: { id: "reservation-1" } }),
    });
  });
  await page.route("**/api/v1/reservasi/antre", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ data: { id: "queue-1" } }),
    });
  });

  await page.goto("http://localhost:3000/buku/buku-1", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Buku Tes" })).toBeVisible();
  await page.getByRole("button", { name: "Ajukan Peminjaman" }).first().click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Ajukan Peminjaman" }).first().click();
  await page.getByRole("button", { name: "Ya, Ajukan Peminjaman" }).click();

  const tombolPengajuan = page.getByRole("button", { name: "Mengirim pengajuan..." });
  await expect(tombolPengajuan).toBeDisabled();
  await expect(tombolPengajuan.locator("svg")).toBeVisible();
  await expect(page.getByText(/Pengajuan peminjaman "Buku Tes" berhasil diajukan/)).toBeVisible();
  selesaikanMuatUlang?.();

  jenisAksi = "antre";
  jumlahDetailRequest = 0;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://localhost:3000/buku/buku-1", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Buku Tes" })).toBeVisible();
  await page.getByRole("button", { name: "Antre Buku" }).first().click();
  await page.getByRole("button", { name: "Batal" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Antre Buku" }).first().click();
  await page.getByRole("button", { name: "Ya, Masuk Antrean" }).click();

  const tombolAntre = page.getByRole("button", { name: "Memproses antrean..." });
  await expect(tombolAntre).toBeDisabled();
  await expect(tombolAntre.locator("svg")).toBeVisible();
  await expect(page.getByText(/Berhasil masuk antrean buku "Buku Tes"/)).toBeVisible();
  expect(pageErrors).toEqual([]);
});
