import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { BookOpenCheck, Building2, FileSpreadsheet, Landmark, ShieldCheck, Users } from 'lucide-react';
import { auth, googleProvider } from '../firebase';

export function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSignIn = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan akun Google.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between">
      <header className="bg-white border-b border-slate-200 px-6 lg:px-12 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <svg
              className="w-8 h-8 text-blue-900 shrink-0"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
            >
              <rect x="2" y="2" width="28" height="28" rx="6" fill="currentColor" />
              <path
                d="M9 10.5C9 9.67 9.67 9 10.5 9H15.5V23H10.5C9.67 23 9 22.33 9 21.5V10.5Z"
                fill="#FFFFFF"
              />
              <path
                d="M16.5 9H21.5C22.33 9 23 9.67 23 10.5V21.5C23 22.33 22.33 23 21.5 23H16.5V9Z"
                fill="#F59E0B"
              />
            </svg>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              SIAS-SD
            </span>
          </div>
          <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap shrink-0">
            Sistem Administrasi Sekolah Dasar · Kurikulum Merdeka & BOSP
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs font-medium text-blue-900 tracking-wide">
              Tata Kelola Sekolah Dasar Terpadu
            </p>
            <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
              Administrasi Sekolah Dasar Lengkap Sesuai Regulasi Terbaru
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
              Kelola data induk peserta didik Dapodik, PTK, presensi harian, penilaian KKTP Kurikulum Merdeka, projek P5, Buku Kas Umum BOSP, tata naskah persuratan, hingga inventaris sarana prasarana dalam satu sistem terintegrasi.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="flex items-center gap-2.5 text-slate-900 font-semibold text-sm mb-1">
                  <Users className="w-4 h-4 text-blue-900 shrink-0" />
                  <span>Kesiswaan & GTK Dapodik</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Validasi NISN 10 digit, pemetaan Fase A/B/C otomatis, serta beban mengajar JTM guru.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="flex items-center gap-2.5 text-slate-900 font-semibold text-sm mb-1">
                  <BookOpenCheck className="w-4 h-4 text-blue-900 shrink-0" />
                  <span>Kurikulum Merdeka & P5</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Penilaian sumatif berbasis KKTP, deskripsi capaian kompetensi, cetak rapor, dan 6 tema P5.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="flex items-center gap-2.5 text-slate-900 font-semibold text-sm mb-1">
                  <Landmark className="w-4 h-4 text-blue-900 shrink-0" />
                  <span>Keuangan BOSP / ARKAS</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Pencatatan BKU pemasukan dan pengeluaran sesuai 8 SNP dan komponen Juknis BOSP.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="flex items-center gap-2.5 text-slate-900 font-semibold text-sm mb-1">
                  <FileSpreadsheet className="w-4 h-4 text-blue-900 shrink-0" />
                  <span>Persuratan & Sarpras</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Agenda surat dinas, cetak surat keterangan siswa dengan kop sekolah, dan KIB aset.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
                  <Building2 className="w-4 h-4 text-blue-900" />
                  <span>Portal Operator & Kepala Sekolah</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900">
                  Masuk ke Ruang Kerja Sekolah
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Gunakan akun Google terverifikasi untuk menyimpan dan mengelola arsip administrasi sekolah Anda secara aman di cloud.
                </p>
              </div>

              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                onClick={handleSignIn}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 px-5 py-3 bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{loading ? 'Memproses Autentikasi...' : 'Masuk dengan Akun Google'}</span>
              </button>

              <p className="text-xs text-slate-500 leading-relaxed pt-2 border-t border-slate-100">
                Data setiap satuan pendidikan terisolasi berdasarkan identitas operator yang masuk dan dapat diekspor ke format CSV maupun dokumen siap cetak.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="bg-white border-t border-slate-200 px-6 py-4 text-center text-xs text-slate-500">
        SIAS-SD · Acuan Permendikbudristek No. 12 Tahun 2024, No. 21 Tahun 2022, No. 63 Tahun 2022, dan No. 22 Tahun 2023
      </footer>
    </div>
  );
}
