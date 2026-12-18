import { useMemo, useState, type FormEvent } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Pencil, Plus, Printer, Search, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  MAPEL_KURIKULUM_MERDEKA_SD,
  type Assessment,
  type AttendanceRecord,
  type FaseKurikulum,
  type SchoolProfile,
  type Student,
} from '../types/school';
import { getPredikatKktp } from '../utils/format';
import { stripEmptyOptional, trimMax } from '../utils/validation';
import { PrintRaporModal } from './PrintModals';

interface CurriculumModuleProps {
  uid: string;
  students: Student[];
  assessments: Assessment[];
  attendance: AttendanceRecord[];
  profile: SchoolProfile | null;
  onRefresh: () => Promise<void>;
}

export function CurriculumModule({
  uid,
  students,
  assessments,
  attendance,
  profile,
  onRefresh,
}: CurriculumModuleProps) {
  const [search, setSearch] = useState('');
  const [faseFilter, setFaseFilter] = useState<'Semua' | FaseKurikulum>('Semua');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [raporStudent, setRaporStudent] = useState<Student | null>(null);

  const [studentId, setStudentId] = useState('');
  const [mataPelajaran, setMataPelajaran] = useState('');
  const [nilaiSumatif, setNilaiSumatif] = useState(85);
  const [capaianKompetensi, setCapaianKompetensi] = useState('');
  const [ekstrakurikuler, setEkstrakurikuler] = useState('Pramuka');
  const [predikatEkskul, setPredikatEkskul] = useState<'Sangat Baik' | 'Baik' | 'Cukup' | '-'>('Baik');
  const [catatanWaliKelas, setCatatanWaliKelas] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const activeStudents = useMemo(() => students.filter((s) => s.status === 'Aktif'), [students]);

  const selectedStudentObj = useMemo(
    () => activeStudents.find((s) => s.id === studentId) || students.find((s) => s.id === studentId),
    [activeStudents, students, studentId],
  );

  const availableSubjects = useMemo(() => {
    const fase = selectedStudentObj?.fase || 'A';
    return MAPEL_KURIKULUM_MERDEKA_SD[fase];
  }, [selectedStudentObj]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assessments.filter((a) => {
      if (faseFilter !== 'Semua' && a.fase !== faseFilter) return false;
      if (q) {
        return (
          a.namaSiswa.toLowerCase().includes(q) ||
          a.mataPelajaran.toLowerCase().includes(q) ||
          a.nisn.includes(q)
        );
      }
      return true;
    });
  }, [assessments, search, faseFilter]);

  const openCreate = () => {
    const first = activeStudents[0];
    setEditingId(null);
    setStudentId(first?.id || '');
    const mapels = MAPEL_KURIKULUM_MERDEKA_SD[first?.fase || 'A'];
    setMataPelajaran(mapels[0] || 'Bahasa Indonesia');
    setNilaiSumatif(85);
    setCapaianKompetensi('');
    setEkstrakurikuler('Pramuka');
    setPredikatEkskul('Baik');
    setCatatanWaliKelas('');
    setFormError(null);
    setShowModal(true);
  };

  const openEdit = (a: Assessment) => {
    setEditingId(a.id);
    setStudentId(a.studentId);
    setMataPelajaran(a.mataPelajaran);
    setNilaiSumatif(a.nilaiSumatif);
    setCapaianKompetensi(a.capaianKompetensi);
    setEkstrakurikuler(a.ekstrakurikuler || 'Pramuka');
    setPredikatEkskul(a.predikatEkskul || 'Baik');
    setCatatanWaliKelas(a.catatanWaliKelas || '');
    setFormError(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedStudentObj) {
      setFormError('Pilih peserta didik terlebih dahulu.');
      return;
    }
    const score = Number(nilaiSumatif);
    if (Number.isNaN(score) || score < 0 || score > 100) {
      setFormError('Nilai sumatif harus antara 0 sampai 100.');
      return;
    }
    if (capaianKompetensi.trim().length < 5) {
      setFormError('Deskripsi capaian kompetensi KKTP wajib diisi minimal 5 karakter.');
      return;
    }

    setSaving(true);
    const predikatKktp = getPredikatKktp(score);
    const payload = stripEmptyOptional({
      ownerId: uid,
      studentId: selectedStudentObj.id,
      namaSiswa: trimMax(selectedStudentObj.namaLengkap, 120),
      nisn: selectedStudentObj.nisn,
      kelas: selectedStudentObj.kelas,
      fase: selectedStudentObj.fase,
      tahunAjaran: profile?.tahunAjaran || '2026/2027',
      semester: profile?.semester || 'Ganjil',
      mataPelajaran: trimMax(mataPelajaran, 80),
      nilaiSumatif: score,
      predikatKktp,
      capaianKompetensi: trimMax(capaianKompetensi, 600),
      ekstrakurikuler: trimMax(ekstrakurikuler, 120) || undefined,
      predikatEkskul: ekstrakurikuler.trim() ? predikatEkskul : undefined,
      catatanWaliKelas: trimMax(catatanWaliKelas, 400) || undefined,
      updatedAt: serverTimestamp(),
    });

    try {
      if (editingId) {
        const { ownerId: _o, studentId: _s, namaSiswa: _n, nisn: _ni, ...updateData } = payload;
        await updateDoc(doc(db, 'assessments', editingId), updateData);
      } else {
        await addDoc(collection(db, 'assessments'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      setShowModal(false);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, editingId ? OperationType.UPDATE : OperationType.CREATE, 'assessments');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (a: Assessment) => {
    if (!window.confirm(`Hapus penilaian "${a.mataPelajaran}" milik ${a.namaSiswa}?`)) return;
    try {
      await deleteDoc(doc(db, 'assessments', a.id));
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `assessments/${a.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Asesmen Kurikulum Merdeka & Rapor SD</h2>
          <p className="text-sm text-slate-600">
            Penilaian sumatif berbasis Kriteria Ketercapaian Tujuan Pembelajaran (KKTP), deskripsi kompetensi, dan cetak rapor.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          disabled={activeStudents.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-900 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Input Nilai Sumatif</span>
        </button>
      </div>

      {/* Filter bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama siswa, NISN, atau mata pelajaran..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['Semua', 'A', 'B', 'C'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFaseFilter(f)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                faseFilter === f ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {f === 'Semua' ? 'Semua Fase' : `Fase ${f}`}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-800">Belum ada data penilaian Kurikulum Merdeka.</p>
            <p className="text-xs text-slate-500">
              {activeStudents.length === 0
                ? 'Tambahkan peserta didik terlebih dahulu untuk mulai mengisi asesmen.'
                : 'Klik "Input Nilai Sumatif" untuk mencatat capaian kompetensi siswa.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4">Peserta Didik</th>
                  <th className="py-3 px-4">Mata Pelajaran</th>
                  <th className="py-3 px-4 text-right">Sumatif</th>
                  <th className="py-3 px-4">Predikat KKTP</th>
                  <th className="py-3 px-4">Capaian Kompetensi</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((a) => {
                  const stObj = students.find((s) => s.id === a.studentId);
                  return (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900">{a.namaSiswa}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          Kelas {a.kelas} · Fase {a.fase} · {a.nisn}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-800 font-medium">{a.mataPelajaran}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-slate-900">
                        {a.nilaiSumatif}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            a.predikatKktp === 'Sangat Baik' || a.predikatKktp === 'Baik'
                              ? 'text-green-700'
                              : a.predikatKktp === 'Cukup'
                                ? 'text-amber-700'
                                : 'text-red-700'
                          }
                        >
                          {a.predikatKktp}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-md">
                        <p className="line-clamp-2 leading-relaxed">{a.capaianKompetensi}</p>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {stObj && (
                            <button
                              type="button"
                              onClick={() => setRaporStudent(stObj)}
                              title="Pratinjau & Cetak Rapor Siswa"
                              className="p-1.5 text-slate-500 hover:text-blue-900 rounded-md hover:bg-slate-100 cursor-pointer"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(a)}
                            title="Edit Nilai"
                            className="p-1.5 text-slate-500 hover:text-blue-900 rounded-md hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(a)}
                            title="Hapus Nilai"
                            className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="text-base font-semibold text-slate-900">
                {editingId ? 'Ubah Penilaian Sumatif' : 'Input Nilai Sumatif Kurikulum Merdeka'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Peserta Didik *</label>
                  <select
                    disabled={Boolean(editingId)}
                    value={studentId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setStudentId(id);
                      const st = activeStudents.find((s) => s.id === id);
                      if (st) {
                        const list = MAPEL_KURIKULUM_MERDEKA_SD[st.fase];
                        if (!list.includes(mataPelajaran)) setMataPelajaran(list[0]);
                      }
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                  >
                    {activeStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.namaLengkap} (Kelas {s.rombel} · Fase {s.fase})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Mata Pelajaran (Fase {selectedStudentObj?.fase || 'A'}) *
                  </label>
                  <select
                    value={mataPelajaran}
                    onChange={(e) => setMataPelajaran(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {availableSubjects.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nilai Sumatif (0–100) *</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={nilaiSumatif}
                    onChange={(e) => setNilaiSumatif(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Predikat KKTP (Otomatis)</label>
                  <input
                    type="text"
                    readOnly
                    value={getPredikatKktp(Number(nilaiSumatif) || 0)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 bg-slate-50 rounded-lg font-medium text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Deskripsi Capaian Kompetensi (Rapor Kurikulum Merdeka) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={capaianKompetensi}
                  onChange={(e) => setCapaianKompetensi(e.target.value)}
                  placeholder="Contoh: Menunjukkan pemahaman yang sangat baik dalam memahami gagasan utama teks informatif dan operasi hitung bilangan cacah."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ekstrakurikuler</label>
                  <input
                    type="text"
                    value={ekstrakurikuler}
                    onChange={(e) => setEkstrakurikuler(e.target.value)}
                    placeholder="Pramuka / UKS / Tari"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Predikat Ekstrakurikuler</label>
                  <select
                    value={predikatEkskul}
                    onChange={(e) => setPredikatEkskul(e.target.value as 'Sangat Baik' | 'Baik' | 'Cukup' | '-')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Sangat Baik">Sangat Baik</option>
                    <option value="Baik">Baik</option>
                    <option value="Cukup">Cukup</option>
                    <option value="-">-</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Catatan Wali Kelas</label>
                <input
                  type="text"
                  value={catatanWaliKelas}
                  onChange={(e) => setCatatanWaliKelas(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Nilai'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {raporStudent && (
        <PrintRaporModal
          student={raporStudent}
          assessments={assessments}
          attendance={attendance}
          profile={profile}
          onClose={() => setRaporStudent(null)}
        />
      )}
    </div>
  );
}
