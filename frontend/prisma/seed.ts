import { PrismaClient, KodePeran, StatusEksemplar } from "@prisma/client";
import bcrypt from "bcryptjs";
import { validatePasswordPolicy } from "../src/server/password-policy";
import { MOCK_BOOKS } from "./catalog-data";

const prisma = new PrismaClient();

async function main() {
  const initialPassword = process.env.INITIAL_ACCOUNT_PASSWORD;
  if (!initialPassword) {
    throw new Error(
      "Environment variable INITIAL_ACCOUNT_PASSWORD wajib disetel sebelum menjalankan seed."
    );
  }

  const policy = validatePasswordPolicy(initialPassword);
  if (!policy.valid) {
    throw new Error(`INITIAL_ACCOUNT_PASSWORD tidak memenuhi kebijakan: ${policy.message}`);
  }

  const passwordHash = await bcrypt.hash(initialPassword, 10);

  // 1. Pastikan KebijakanSistem default tersedia
  await prisma.kebijakanSistem.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      durasi_pinjam_hari: 7,
      denda_per_hari: 500,
      batas_pengambilan_jam: 24,
      kuota_aktif_maks: 1,
    },
  });

  // 2. Tiga Akun Awal Nyata (email null, wajib_ganti_password true)
  const initialAccounts: Array<{
    nomor_induk: string;
    nama_lengkap: string;
    kelas_atau_jabatan: string;
    peran: KodePeran[];
    is_admin_master: boolean;
  }> = [
      {
        nomor_induk: "2425011",
        nama_lengkap: "Muhammad Choerul Akbar",
        kelas_atau_jabatan: "XII-SIJA",
        peran: ["warga", "admin", "admin_master"],
        is_admin_master: true,
      },
      {
        nomor_induk: "2425004",
        nama_lengkap: "Faray Saleh Abdat",
        kelas_atau_jabatan: "Kelas 12 SIJA",
        peran: ["warga", "admin"],
        is_admin_master: false,
      },
      {
        nomor_induk: "2425005",
        nama_lengkap: "Halipah Mubarok",
        kelas_atau_jabatan: "Belum ditentukan",
        peran: ["warga"],
        is_admin_master: false,
      },
    ];

  for (const acc of initialAccounts) {
    await prisma.pengguna.upsert({
      where: { nomor_induk: acc.nomor_induk },
      update: {
        nama_lengkap: acc.nama_lengkap,
        kelas_atau_jabatan: acc.kelas_atau_jabatan,
        peran: acc.peran,
        is_admin_master: acc.is_admin_master,
      },
      create: {
        nomor_induk: acc.nomor_induk,
        nama_lengkap: acc.nama_lengkap,
        email: null,
        kelas_atau_jabatan: acc.kelas_atau_jabatan,
        password_hash: passwordHash,
        wajib_ganti_password: true,
        peran: acc.peran,
        is_admin_master: acc.is_admin_master,
        status_blokir: "normal",
      },
    });
  }

  // 3. Pastikan kategori & seluruh buku katalog (termasuk Hujan, Gadis Kretek, Laskar Pelangi, Bumi, Laut Bercerita, Cantik Itu Luka) tersimpan tanpa menghapus buku yang sudah ada
  const slugify = (s: string) =>
    s
      .toLowerCase()
      .replace(/&/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

  let barcodeSeq = 1001;

  for (const b of MOCK_BOOKS) {
    const slug = slugify(b.kategori_nama);
    const kategori = await prisma.kategori.upsert({
      where: { slug },
      update: { nama: b.kategori_nama },
      create: { nama: b.kategori_nama, slug },
    });

    const existingBook = await prisma.buku.findUnique({
      where: { isbn: b.isbn },
      include: { eksemplar: true },
    });

    if (!existingBook) {
      const createdBook = await prisma.buku.create({
        data: {
          judul: b.judul,
          penulis: b.penulis,
          penerbit: b.penerbit,
          tahun_terbit: b.tahun,
          isbn: b.isbn,
          nomor_panggil: b.nomor_panggil,
          sinopsis: b.sinopsis,
          cover_url: b.cover_url || "/images/defaults/cover-umum.webp",
          kategori_id: kategori.id,
        },
      });

      const copyCount = Math.min(3, Math.max(1, b.total_eksemplar > 0 ? 2 : 1));
      const isZeroStock = b.eksemplar_tersedia === 0;

      for (let i = 0; i < copyCount; i++) {
        const kode_barcode = `BK-${barcodeSeq++}`;
        const status: StatusEksemplar = isZeroStock ? "dipinjam" : "tersedia";
        await prisma.eksemplar.create({
          data: {
            buku_id: createdBook.id,
            kode_barcode,
            lokasi_rak: "Rak A1",
            status,
          },
        });
      }
    } else {
      // Pastikan cover_url & nomor_panggil terisi rapi tanpa menimpa data lain
      await prisma.buku.update({
        where: { id: existingBook.id },
        data: {
          cover_url: b.cover_url || existingBook.cover_url,
          nomor_panggil: existingBook.nomor_panggil ?? b.nomor_panggil,
        },
      });
    }
  }

  const totalBuku = await prisma.buku.count();
  const totalEksemplar = await prisma.eksemplar.count();
  const totalPengguna = await prisma.pengguna.count({ where: { deleted_at: null } });

  console.log("Seed selesai:", { totalBuku, totalEksemplar, totalPengguna });
}

main()
  .catch((e) => {
    console.error("Seed gagal:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
