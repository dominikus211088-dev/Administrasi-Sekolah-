import { ArrowRight, BookOpen, Database, FileText, Landmark, Package, Users } from 'lucide-react';
import type {
  Assessment,
  AttendanceRecord,
  BosTransaction,
  InventoryItem,
  Letter,
  ModuleKey,
  P5Project,
  SchoolProfile,
  StaffMember,
  Student,
} from '../types/school';
import { formatDateId, formatRupiah } from '../utils/format';

interface DashboardOverviewProps {
  profile: SchoolProfile | null;
  students: Student[];
  staff: StaffMember[];
  attendance: AttendanceRecord[];
  assessments: Assessment[];
  p5Projects: P5Project[];
  bosTransactions: BosTransaction[];
  letters: Letter[];
  inventory: InventoryItem[];
  seeding: boolean;
  onSeedDemo: () => Promise<void>;
  onNavigate: (mod: ModuleKey) => void;
}

export function DashboardOverview({
  profile,
  students,
  staff,
  attendance,
  assessments,
  p5Projects,
  bosTransactions,
  letters,
  inventory,
  seeding,
  onSeedDemo,
  onNavigate,
}: DashboardOverviewProps) {
  const activeStudents = students.filter((s) => s.status === 'Aktif');
  const activeStaff = staff.filter((g) => g.statusAktif === 'Aktif');

  const totalMasuk = bosTransactions
    .filter((t) => t.jenis === 'Pemasukan')
    .reduce((sum, t) => sum + t.nominal, 0);
  const totalKeluar = bosTransactions
    .filter((t) => t.jenis === 'Pengeluaran')
    .reduce((sum, t) => sum + t.nominal, 0);
  const saldoBos = totalMasuk - totalKeluar;

  const totalAsetNilai = inventory.reduce((sum, i) => sum + i.nilaiPerolehan, 0);
  const asetBaik = inventory.filter((i) => i.kondisi === 'Baik').length;

  const faseStats = (['A', 'B', 'C'] as const).map((fase) => {
    const list = activeStudents.filter((s) => s.fase === fase);
    const lCount = list.filter((s) => s.jenisKelamin === 'L').length;
    const pCount = list.filter((s) => s.jenisKelamin === 'P').length;
    const pipCount = list.filter((s) => s.penerimaPip).length;
    const kelasLabel = fase === 'A' ? 'Kelas 1 – 2' : fase === 'B' ? 'Kelas 3 – 4' : 'Kelas 5 – 6';
    return { fase, kelasLabel, total: list.length, lCount, pCount, pipCount };
  });

  const canSeed = !profile?.seededDemo && students.length === 0 && staff.length === 0;

  return (
    <div className="space-y-8">
      {/* Header / School Identity Banner */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-blue-900">
            {profile ? `NPSN ${profile.npsn} · Status ${profile.statusSekolah} · Akreditasi ${profile.akreditasi}` : 'Identitas Satuan Pendidikan Belum Diatur'}
          </p>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            {profile?.namaSekolah || 'Satuan Pendidikan Sekolah Dasar'}
          </h2>
          <p className="text-sm text-slate-600">
            {profile
              ? `Kepala Sekolah: ${profile.kepalaSekolah} · Tahun Ajaran ${profile.tahunAjaran} Semester ${profile.semester} · ${profile.kurikulum}`
              : 'Silakan lengkapi Profil Sekolah atau muat data contoh resmi untuk mulai mengelola administrasi SD.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {canSeed && (
            <button
              type="button"
              onClick={onSeedDemo}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Database className="w-4 h-4 shrink-0" />
              <span>{seeding ? 'Memuat Data Contoh...' : 'Muat Data Contoh Sekolah'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Atur Profil Sekolah</span>
          </button>
        </div>
      </section>

      {/* 4-Column Executive KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Peserta Didik Aktif</span>
            <Users className="w-4 h-4 text-blue-900" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900 tabular-nums">{activeStudents.length}</p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {students.filter((s) => s.penerimaPip).length} penerima PIP · {attendance.length} log presensi
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Pendidik & Tendik (GTK)</span>
            <BookOpen className="w-4 h-4 text-blue-900" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900 tabular-nums">{activeStaff.length}</p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {activeStaff.filter((g) => g.sertifikasi).length} bersertifikat pendidik · {p5Projects.length} projek P5
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Saldo Kas BOSP</span>
            <Landmark className="w-4 h-4 text-blue-900" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900 tabular-nums">{formatRupiah(saldoBos)}</p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              Serapan {formatRupiah(totalKeluar)} dari {formatRupiah(totalMasuk)}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Sarpras & Persuratan</span>
            <Package className="w-4 h-4 text-blue-900" />
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900 tabular-nums">{formatRupiah(totalAsetNilai)}</p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {asetBaik}/{inventory.length} aset kondisi baik · {letters.length} arsip surat
            </p>
          </div>
        </div>
      </section>

      {/* Main Split: Fase Distribution + Regulatory Compliance & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Sebaran Peserta Didik per Fase Kurikulum Merdeka
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pemetaan struktur fase sesuai Permendikbudristek No. 12 Tahun 2024
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-900 hover:text-blue-700 cursor-pointer whitespace-nowrap"
            >
              <span>Kelola Siswa</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-6">Fase</th>
                  <th className="py-3 px-4">Jenjang Kelas</th>
                  <th className="py-3 px-4 text-right">Laki-laki</th>
                  <th className="py-3 px-4 text-right">Perempuan</th>
                  <th className="py-3 px-4 text-right">Penerima PIP</th>
                  <th className="py-3 px-6 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {faseStats.map((row) => (
                  <tr key={row.fase} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-6 font-semibold text-slate-900">Fase {row.fase}</td>
                    <td className="py-3.5 px-4 text-slate-600">{row.kelasLabel}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">{row.lCount}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">{row.pCount}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">{row.pipCount}</td>
                    <td className="py-3.5 px-6 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {row.total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
            <span>
              Total Nilai Rapor Terekam: <strong className="text-slate-900 tabular-nums">{assessments.length}</strong> entri asesmen sumatif & KKTP
            </span>
            <button
              type="button"
              onClick={() => onNavigate('curriculum')}
              className="text-blue-900 font-medium hover:underline cursor-pointer"
            >
              Buka Penilaian & Cetak Rapor
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl flex flex-col justify-between">
          <div>
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Agenda Surat & Kepatuhan Regulasi
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('letters')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-900 hover:text-blue-700 cursor-pointer whitespace-nowrap"
              >
                <span>Tata Usaha</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {letters.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Belum ada catatan surat masuk atau surat keluar.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {letters.slice(0, 3).map((letter) => (
                    <li key={letter.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-mono text-slate-700">{letter.nomorSurat}</span>
                        <span className="tabular-nums">{formatDateId(letter.tanggalSurat)}</span>
                      </div>
                      <p className="text-sm font-medium text-slate-900 line-clamp-1">
                        {letter.perihal}
                      </p>
                      <p className="text-xs text-slate-500">
                        {letter.arah} · {letter.pengirimTujuan} · {letter.statusDisposisi}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
              <FileText className="w-3.5 h-3.5 text-blue-900 shrink-0" />
              <span>Acuan Standar Operasional</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Permendikbudristek 12/2024 (Kurikulum Merdeka & Pramuka), 21/2022 (Standar Penilaian KKTP), 63/2022 (Juknis BOSP), dan 22/2023 (Standar Sarpras).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
