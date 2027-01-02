import { PrismaClient, KodePeran, StatusEksemplar } from "@prisma/client";
import bcrypt from "bcryptjs";
import { validatePasswordPolicy } from "../src/server/password-policy";
import { buatSlugBukuUnik } from "../src/lib/slug-buku";
import { MOCK_BOOKS } from "./catalog-data";

const prisma = new PrismaClient();

async function main() {
  const initialPassword = process.env.INITIAL_ACCOUNT_PASSWORD || "Warga@1992";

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

  // 2. Akun roster warga (email null, wajib_ganti_password true)
  const initialAccounts: Array<{
    nomor_induk: string;
    nama_lengkap: string;
    jabatan: "siswa" | "guru" | "staf";
    kelas: string;
    jurusan: string;
    peran: KodePeran[];
    is_admin_master: boolean;
  }> = [];
  const buatAkunWarga = (
    nomor_induk: string,
    nama_lengkap: string
  ): (typeof initialAccounts)[number] => ({
    nomor_induk,
    nama_lengkap,
    jabatan: "siswa",
    kelas: "XII",
    jurusan: "SIJA",
    peran: ["warga"],
    is_admin_master: false,
  });
  const akbarAccount = {
    nomor_induk: "2425010",
    nama_lengkap: "Muhammad Choerul Akbar",
    jabatan: "siswa" as const,
    kelas: "XII",
    jurusan: "SIJA",
    peran: ["warga", "admin", "admin_master"] as KodePeran[],
    is_admin_master: true,
  };
  initialAccounts.push(
    buatAkunWarga("2425001", "Abidzar Al-Gifarri"),
    buatAkunWarga("2425002", "Breza Artha Medico"),
    buatAkunWarga("2425003", "Faray Saleh Abdad"),
    buatAkunWarga("2425004", "Gusti Prayoga"),
    buatAkunWarga("2425005", "Halipah Mubarok"),
    buatAkunWarga("2425006", "Khalik Syahir"),
    buatAkunWarga("2425007", "Maajid Pratama"),
    buatAkunWarga("2425008", "Muhamad Nashiruddin Al Husaini"),
    buatAkunWarga("2425009", "Muhammad Azan Ohorella"),
    akbarAccount,
    buatAkunWarga("2425011", "Muhammad Dzurunnafis Khairudin"),
    buatAkunWarga("2425012", "Muhammad Faadhil Ziyad Daniyal"),
    buatAkunWarga("2425013", "Muhammad Farhan"),
    buatAkunWarga("2425014", "Muhammad Fatihah Rizqi"),
    buatAkunWarga("2425015", "Muhammad Ihsan"),
    buatAkunWarga("2425016", "Muhammad Inzi Alfarizi"),
    buatAkunWarga("2425017", "Muhammad Syauqi Azka"),
    buatAkunWarga("2425018", "Najieb El Bawafi"),
    buatAkunWarga("2425019", "Naufal Aziz Nabigh Siagian"),
    buatAkunWarga("2425020", "Rafarel Haidar Yastaqi"),
    buatAkunWarga("2425021", "Rafka Aditiya Ramadhan"),
    buatAkunWarga("2425022", "Sutan Landung Ayunan"),
    {
      nomor_induk: "1234567",
      nama_lengkap: "Udin Jaya",
      jabatan: "guru",
      kelas: "",
      jurusan: "",
      peran: ["warga"],
      is_admin_master: false,
    }
  );

  const existingAkbar = await prisma.pengguna.findFirst({
    where: { nama_lengkap: akbarAccount.nama_lengkap },
  });

  if (existingAkbar) {
    await prisma.pengguna.update({
      where: { id: existingAkbar.id },
      data: {
        nomor_induk: akbarAccount.nomor_induk,
        jabatan: akbarAccount.jabatan,
        kelas: akbarAccount.kelas,
        jurusan: akbarAccount.jurusan,
      },
    });
  } else {
    await prisma.pengguna.create({
      data: {
        ...akbarAccount,
        email: null,
        password_hash: passwordHash,
        wajib_ganti_password: true,
        status_blokir: "normal",
      },
    });
  }

  for (const acc of initialAccounts.filter(
    (account) => account.nama_lengkap !== akbarAccount.nama_lengkap
  )) {
    await prisma.pengguna.upsert({
      where: { nomor_induk: acc.nomor_induk },
      update: {
        nama_lengkap: acc.nama_lengkap,
        jabatan: acc.jabatan,
        kelas: acc.kelas,
        jurusan: acc.jurusan,
        peran: acc.peran,
        is_admin_master: acc.is_admin_master,
      },
      create: {
        nomor_induk: acc.nomor_induk,
        nama_lengkap: acc.nama_lengkap,
        email: null,
        jabatan: acc.jabatan,
        kelas: acc.kelas,
        jurusan: acc.jurusan,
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
      const slugBuku = await buatSlugBukuUnik(b.judul, async (candidate) =>
        Boolean(
          await prisma.buku.findUnique({
            where: { slug: candidate },
            select: { id: true },
          })
        )
      );
      const createdBook = await prisma.buku.create({
        data: {
          slug: slugBuku,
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
            lokasi_rak: "Belum ditentukan",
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
