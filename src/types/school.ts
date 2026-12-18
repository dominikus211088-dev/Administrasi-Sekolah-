import type { Timestamp } from 'firebase/firestore';

export type ModuleKey =
  | 'overview'
  | 'students'
  | 'staff'
  | 'attendance'
  | 'curriculum'
  | 'p5'
  | 'bos'
  | 'letters'
  | 'inventory'
  | 'profile';

export type KelasSD = '1' | '2' | '3' | '4' | '5' | '6';
export type FaseKurikulum = 'A' | 'B' | 'C';
export type SemesterType = 'Ganjil' | 'Genap';

export interface SchoolProfile {
  id: string;
  ownerId: string;
  npsn: string;
  nss?: string;
  namaSekolah: string;
  statusSekolah: 'Negeri' | 'Swasta';
  akreditasi: 'A' | 'B' | 'C' | 'Belum Terakreditasi';
  alamat?: string;
  kelurahan?: string;
  kecamatan?: string;
  kabupatenKota?: string;
  provinsi?: string;
  kodePos?: string;
  telepon?: string;
  emailSekolah?: string;
  kepalaSekolah: string;
  nipKepalaSekolah?: string;
  bendaharaBos?: string;
  operatorSekolah?: string;
  tahunAjaran: string;
  semester: SemesterType;
  kurikulum: 'Kurikulum Merdeka' | 'Kurikulum 2013 (Transisi)';
  seededDemo: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Student {
  id: string;
  ownerId: string;
  nis: string;
  nisn: string;
  nik?: string;
  namaLengkap: string;
  jenisKelamin: 'L' | 'P';
  tempatLahir?: string;
  tanggalLahir: string;
  agama: 'Islam' | 'Kristen' | 'Katolik' | 'Hindu' | 'Buddha' | 'Khonghucu';
  kelas: KelasSD;
  rombel: string;
  fase: FaseKurikulum;
  namaAyah?: string;
  namaIbu?: string;
  noHpOrtu?: string;
  alamat?: string;
  penerimaPip: boolean;
  status: 'Aktif' | 'Mutasi Keluar' | 'Lulus';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StaffMember {
  id: string;
  ownerId: string;
  namaLengkap: string;
  nip?: string;
  nuptk?: string;
  jenisKelamin: 'L' | 'P';
  jabatan:
    | 'Kepala Sekolah'
    | 'Guru Kelas'
    | 'Guru PAI'
    | 'Guru PJOK'
    | 'Guru Bahasa Inggris'
    | 'Tenaga Administrasi'
    | 'Operator Dapodik'
    | 'Pustakawan'
    | 'Penjaga Sekolah';
  statusKepegawaian: 'PNS' | 'PPPK' | 'GTT/Honorer' | 'PTT';
  pangkatGolongan?: string;
  pendidikanTerakhir?: string;
  sertifikasi: boolean;
  jtmPerMinggu: number;
  waliKelas?: string;
  noHp?: string;
  statusAktif: 'Aktif' | 'Cuti' | 'Mutasi/Pensiun';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AttendanceRecord {
  id: string;
  ownerId: string;
  studentId: string;
  namaSiswa: string;
  kelas: KelasSD;
  rombel: string;
  tanggal: string;
  status: 'Hadir' | 'Sakit' | 'Izin' | 'Alpa';
  keterangan?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Assessment {
  id: string;
  ownerId: string;
  studentId: string;
  namaSiswa: string;
  nisn: string;
  kelas: KelasSD;
  fase: FaseKurikulum;
  tahunAjaran: string;
  semester: SemesterType;
  mataPelajaran: string;
  nilaiSumatif: number;
  predikatKktp: 'Perlu Bimbingan' | 'Cukup' | 'Baik' | 'Sangat Baik';
  capaianKompetensi: string;
  ekstrakurikuler?: string;
  predikatEkskul?: 'Sangat Baik' | 'Baik' | 'Cukup' | '-';
  catatanWaliKelas?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface P5Project {
  id: string;
  ownerId: string;
  judulProjek: string;
  tema:
    | 'Gaya Hidup Berkelanjutan'
    | 'Kearifan Lokal'
    | 'Bhinneka Tunggal Ika'
    | 'Bangunlah Jiwa dan Raganya'
    | 'Rekayasa dan Teknologi'
    | 'Kewirausahaan';
  fase: FaseKurikulum;
  kelasTarget: string;
  dimensiUtama: string;
  tahunAjaran: string;
  semester: SemesterType;
  koordinator: string;
  status: 'Perencanaan' | 'Pelaksanaan' | 'Panen Karya' | 'Selesai';
  capaianUmum: 'BB' | 'MB' | 'BSH' | 'SB';
  deskripsiProjek?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BosTransaction {
  id: string;
  ownerId: string;
  tanggal: string;
  noBukti: string;
  jenis: 'Pemasukan' | 'Pengeluaran';
  sumberDana: 'BOS Reguler' | 'BOS Kinerja' | 'BOS Daerah' | 'Lainnya';
  komponenBosp: string;
  standarSnp: string;
  uraian: string;
  nominal: number;
  statusSpj: 'Terverifikasi' | 'Draft SPJ';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Letter {
  id: string;
  ownerId: string;
  arah: 'Surat Masuk' | 'Surat Keluar';
  nomorSurat: string;
  tanggalSurat: string;
  klasifikasi:
    | 'Undangan Dinas'
    | 'Edaran'
    | 'Surat Tugas'
    | 'Surat Keterangan Siswa'
    | 'Surat Mutasi'
    | 'Laporan BOSP'
    | 'Lainnya';
  pengirimTujuan: string;
  perihal: string;
  sifat: 'Biasa' | 'Penting' | 'Segera';
  statusDisposisi: 'Menunggu Disposisi' | 'Ditindaklanjuti' | 'Diarsipkan';
  catatan?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface InventoryItem {
  id: string;
  ownerId: string;
  kodeBarang: string;
  namaBarang: string;
  kategori:
    | 'Meubelair'
    | 'TIK & Elektronik'
    | 'Buku & Perpustakaan'
    | 'Alat Peraga Edukatif'
    | 'Olahraga & UKS'
    | 'Bangunan & Ruang';
  lokasiRuang: string;
  tahunPerolehan: string;
  sumberDana: 'BOS Reguler' | 'APBD/DAK' | 'Hibah/Komite';
  jumlah: number;
  satuan: string;
  kondisi: 'Baik' | 'Rusak Ringan' | 'Rusak Berat';
  nilaiPerolehan: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const MAPEL_KURIKULUM_MERDEKA_SD: Record<FaseKurikulum, string[]> = {
  A: [
    'Pendidikan Agama dan Budi Pekerti',
    'Pendidikan Pancasila',
    'Bahasa Indonesia',
    'Matematika',
    'Pendidikan Jasmani, Olahraga, dan Kesehatan',
    'Seni dan Budaya',
    'Muatan Lokal',
  ],
  B: [
    'Pendidikan Agama dan Budi Pekerti',
    'Pendidikan Pancasila',
    'Bahasa Indonesia',
    'Matematika',
    'Ilmu Pengetahuan Alam dan Sosial (IPAS)',
    'Pendidikan Jasmani, Olahraga, dan Kesehatan',
    'Seni dan Budaya',
    'Bahasa Inggris',
    'Muatan Lokal',
  ],
  C: [
    'Pendidikan Agama dan Budi Pekerti',
    'Pendidikan Pancasila',
    'Bahasa Indonesia',
    'Matematika',
    'Ilmu Pengetahuan Alam dan Sosial (IPAS)',
    'Pendidikan Jasmani, Olahraga, dan Kesehatan',
    'Seni dan Budaya',
    'Bahasa Inggris',
    'Muatan Lokal',
  ],
};

export const TEMA_P5_SD: P5Project['tema'][] = [
  'Gaya Hidup Berkelanjutan',
  'Kearifan Lokal',
  'Bhinneka Tunggal Ika',
  'Bangunlah Jiwa dan Raganya',
  'Rekayasa dan Teknologi',
  'Kewirausahaan',
];

export const DIMENSI_P5: string[] = [
  'Beriman, Bertakwa kepada Tuhan YME, dan Berakhlak Mulia',
  'Berkebinekaan Global',
  'Bergotong Royong',
  'Mandiri',
  'Bernalar Kritis',
  'Kreatif',
];

export const KOMPONEN_BOSP: string[] = [
  'Penerimaan Peserta Didik Baru',
  'Pengembangan Perpustakaan',
  'Kegiatan Pembelajaran & Ekstrakurikuler',
  'Kegiatan Asesmen & Evaluasi Pembelajaran',
  'Administrasi Kegiatan Sekolah',
  'Pengembangan Profesi Guru & Tendik',
  'Langganan Daya dan Jasa',
  'Pemeliharaan Sarana dan Prasarana',
  'Penyediaan Alat Multi Media Pembelajaran',
  'Pembayaran Honor',
  'Penyaluran Dana BOSP',
];

export const STANDAR_SNP: string[] = [
  'Standar Isi',
  'Standar Proses',
  'Standar Kompetensi Lulusan',
  'Standar Pendidik dan Tenaga Kependidikan',
  'Standar Sarana dan Prasarana',
  'Standar Pengelolaan',
  'Standar Pembiayaan',
  'Standar Penilaian Pendidikan',
];
