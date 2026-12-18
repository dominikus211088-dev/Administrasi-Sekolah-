import { Printer, X } from 'lucide-react';
import type { Assessment, AttendanceRecord, SchoolProfile, Student } from '../types/school';
import { formatDateId, getTodayIso } from '../utils/format';

interface PrintCertProps {
  student: Student;
  profile: SchoolProfile | null;
  onClose: () => void;
}

export function PrintStudentCertificateModal({ student, profile, onClose }: PrintCertProps) {
  const schoolName = profile?.namaSekolah || 'SD Negeri 01 Harapan Nusantara';
  const npsn = profile?.npsn || '20104588';
  const kepala = profile?.kepalaSekolah || 'Kepala Sekolah';
  const nipKepala = profile?.nipKepalaSekolah || '-';
  const kota = profile?.kabupatenKota || 'Kota Jakarta Selatan';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between no-print">
          <h3 className="text-base font-semibold text-slate-900">
            Pratinjau Cetak — Surat Keterangan Aktif Belajar
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-900 text-white text-xs font-medium rounded-lg hover:bg-blue-800 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Dokumen</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-10 text-slate-900 bg-white space-y-6 text-sm leading-relaxed">
          {/* Kop Surat */}
          <div className="border-b-4 border-double border-slate-900 pb-4 text-center space-y-0.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-700">
              Pemerintah {kota} · Dinas Pendidikan
            </p>
            <h1 className="text-xl font-bold uppercase tracking-wide text-slate-900">
              {schoolName}
            </h1>
            <p className="text-xs text-slate-700">
              NPSN: {npsn} · Akreditasi {profile?.akreditasi || 'A'} · {profile?.alamat || 'Jl. Pendidikan No. 14'}, {profile?.kecamatan || 'Cilandak'}
            </p>
          </div>

          <div className="text-center space-y-1 pt-2">
            <h2 className="text-base font-bold underline uppercase">
              Surat Keterangan Aktif Sekolah
            </h2>
            <p className="text-xs font-mono">
              Nomor: 421.2 / SKA-{student.nis} / {new Date().getFullYear()}
            </p>
          </div>

          <p>
            Yang bertanda tangan di bawah ini Kepala {schoolName}, {kota}, menerangkan dengan sesungguhnya bahwa:
          </p>

          <table className="w-full text-sm">
            <tbody className="align-top">
              <tr>
                <td className="py-1 w-48 text-slate-700">Nama Peserta Didik</td>
                <td className="py-1 w-4">:</td>
                <td className="py-1 font-semibold">{student.namaLengkap}</td>
              </tr>
              <tr>
                <td className="py-1 text-slate-700">NIS / NISN</td>
                <td className="py-1">:</td>
                <td className="py-1 font-mono">{student.nis} / {student.nisn}</td>
              </tr>
              <tr>
                <td className="py-1 text-slate-700">Tempat, Tanggal Lahir</td>
                <td className="py-1">:</td>
                <td className="py-1">{student.tempatLahir || '-'}, {formatDateId(student.tanggalLahir)}</td>
              </tr>
              <tr>
                <td className="py-1 text-slate-700">Kelas / Rombel / Fase</td>
                <td className="py-1">:</td>
                <td className="py-1">Kelas {student.kelas} ({student.rombel}) · Fase {student.fase}</td>
              </tr>
              <tr>
                <td className="py-1 text-slate-700">Nama Orang Tua / Wali</td>
                <td className="py-1">:</td>
                <td className="py-1">{student.namaAyah || student.namaIbu || '-'}</td>
              </tr>
              <tr>
                <td className="py-1 text-slate-700">Alamat</td>
                <td className="py-1">:</td>
                <td className="py-1">{student.alamat || '-'}</td>
              </tr>
            </tbody>
          </table>

          <p>
            Adalah benar peserta didik yang terdaftar aktif pada {schoolName} Tahun Ajaran {profile?.tahunAjaran || '2026/2027'} Semester {profile?.semester || 'Ganjil'}.
          </p>
          <p>
            Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.
          </p>

          <div className="pt-8 flex justify-end">
            <div className="w-64 space-y-16">
              <div>
                <p>{kota}, {formatDateId(getTodayIso())}</p>
                <p>Kepala Sekolah,</p>
              </div>
              <div>
                <p className="font-bold underline">{kepala}</p>
                <p className="text-xs font-mono">NIP. {nipKepala}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PrintRaporProps {
  student: Student;
  assessments: Assessment[];
  attendance: AttendanceRecord[];
  profile: SchoolProfile | null;
  onClose: () => void;
}

export function PrintRaporModal({
  student,
  assessments,
  attendance,
  profile,
  onClose,
}: PrintRaporProps) {
  const schoolName = profile?.namaSekolah || 'SD Negeri 01 Harapan Nusantara';
  const studentAssessments = assessments.filter((a) => a.studentId === student.id);
  const studentAttendance = attendance.filter((a) => a.studentId === student.id);
  const sakit = studentAttendance.filter((a) => a.status === 'Sakit').length;
  const izin = studentAttendance.filter((a) => a.status === 'Izin').length;
  const alpa = studentAttendance.filter((a) => a.status === 'Alpa').length;

  const latestWithEkskul = studentAssessments.find((a) => a.ekstrakurikuler);
  const latestWithNote = studentAssessments.find((a) => a.catatanWaliKelas);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full max-h-[92vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white no-print">
          <h3 className="text-base font-semibold text-slate-900">
            Rapor Hasil Belajar Kurikulum Merdeka — {student.namaLengkap}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-900 text-white text-xs font-medium rounded-lg hover:bg-blue-800 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Rapor</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-8 space-y-6 text-sm text-slate-900">
          <div className="text-center border-b-2 border-slate-800 pb-4">
            <h1 className="text-lg font-bold uppercase">
              Laporan Hasil Belajar (Rapor) Kurikulum Merdeka
            </h1>
            <p className="text-xs text-slate-600">
              {schoolName} · NPSN {profile?.npsn || '20104588'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <p><span className="text-slate-500 inline-block w-28">Nama Peserta Didik</span>: <strong>{student.namaLengkap}</strong></p>
              <p><span className="text-slate-500 inline-block w-28">NIS / NISN</span>: <span className="font-mono">{student.nis} / {student.nisn}</span></p>
              <p><span className="text-slate-500 inline-block w-28">Sekolah</span>: {schoolName}</p>
            </div>
            <div className="space-y-1">
              <p><span className="text-slate-500 inline-block w-28">Kelas / Rombel</span>: Kelas {student.kelas} ({student.rombel})</p>
              <p><span className="text-slate-500 inline-block w-28">Fase</span>: Fase {student.fase}</p>
              <p><span className="text-slate-500 inline-block w-28">Tahun Ajaran</span>: {profile?.tahunAjaran || '2026/2027'} · {profile?.semester || 'Ganjil'}</p>
            </div>
          </div>

          <table className="w-full border border-slate-300 border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-300 py-2 px-3 w-10 text-center">No</th>
                <th className="border border-slate-300 py-2 px-3 text-left">Mata Pelajaran</th>
                <th className="border border-slate-300 py-2 px-3 w-20 text-center">Nilai Akhir</th>
                <th className="border border-slate-300 py-2 px-3 w-28 text-left">Predikat KKTP</th>
                <th className="border border-slate-300 py-2 px-3 text-left">Capaian Kompetensi</th>
              </tr>
            </thead>
            <tbody>
              {studentAssessments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="border border-slate-300 py-4 px-3 text-center text-slate-500">
                    Belum ada nilai mata pelajaran yang diinput untuk siswa ini.
                  </td>
                </tr>
              ) : (
                studentAssessments.map((as, idx) => (
                  <tr key={as.id}>
                    <td className="border border-slate-300 py-2 px-3 text-center tabular-nums">{idx + 1}</td>
                    <td className="border border-slate-300 py-2 px-3 font-medium">{as.mataPelajaran}</td>
                    <td className="border border-slate-300 py-2 px-3 text-center font-mono font-semibold tabular-nums">{as.nilaiSumatif}</td>
                    <td className="border border-slate-300 py-2 px-3">{as.predikatKktp}</td>
                    <td className="border border-slate-300 py-2 px-3 leading-relaxed">{as.capaianKompetensi}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            <div className="border border-slate-300 p-3 space-y-1.5">
              <p className="font-semibold text-slate-800">Ekstrakurikuler</p>
              <p>
                Kegiatan: {latestWithEkskul?.ekstrakurikuler || 'Pramuka'} ({latestWithEkskul?.predikatEkskul || 'Baik'})
              </p>
              <p className="font-semibold text-slate-800 pt-2">Catatan Wali Kelas</p>
              <p className="text-slate-700">
                {latestWithNote?.catatanWaliKelas || 'Terus tingkatkan semangat belajar dan kemandirian di sekolah.'}
              </p>
            </div>

            <div className="border border-slate-300 p-3">
              <p className="font-semibold text-slate-800 mb-2">Ketidakhadiran (Semester Berjalan)</p>
              <div className="space-y-1 tabular-nums">
                <p>Sakit : {sakit} hari</p>
                <p>Izin : {izin} hari</p>
                <p>Tanpa Keterangan : {alpa} hari</p>
              </div>
            </div>
          </div>

          <div className="pt-8 grid grid-cols-3 gap-4 text-xs text-center">
            <div className="space-y-16">
              <p>Orang Tua / Wali,</p>
              <p className="font-semibold underline">( .............................. )</p>
            </div>
            <div className="space-y-16">
              <p>Wali Kelas {student.rombel},</p>
              <p className="font-semibold underline">( .............................. )</p>
            </div>
            <div className="space-y-16">
              <p>Mengetahui, Kepala Sekolah</p>
              <div>
                <p className="font-semibold underline">{profile?.kepalaSekolah || 'Kepala Sekolah'}</p>
                <p className="font-mono">NIP. {profile?.nipKepalaSekolah || '-'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
