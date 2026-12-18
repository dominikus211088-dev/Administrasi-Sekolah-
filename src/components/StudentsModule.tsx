import { useMemo, useState, type FormEvent } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Download, Pencil, Plus, Printer, Search, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { KelasSD, SchoolProfile, Student } from '../types/school';
import { downloadCsv, formatDateId, getFaseByKelas } from '../utils/format';
import { stripEmptyOptional, trimMax, validateDateStr, validateNisn } from '../utils/validation';
import { PrintStudentCertificateModal } from './PrintModals';

interface StudentsModuleProps {
  uid: string;
  students: Student[];
  profile: SchoolProfile | null;
  onRefresh: () => Promise<void>;
}

const EMPTY_FORM = {
  nis: '',
  nisn: '',
  nik: '',
  namaLengkap: '',
  jenisKelamin: 'L' as 'L' | 'P',
  tempatLahir: '',
  tanggalLahir: '2018-01-15',
  agama: 'Islam' as Student['agama'],
  kelas: '1' as KelasSD,
  rombel: '1A',
  namaAyah: '',
  namaIbu: '',
  noHpOrtu: '',
  alamat: '',
  penerimaPip: false,
  status: 'Aktif' as Student['status'],
};

export function StudentsModule({ uid, students, profile, onRefresh }: StudentsModuleProps) {
  const [search, setSearch] = useState('');
  const [faseFilter, setFaseFilter] = useState<'Semua' | 'A' | 'B' | 'C'>('Semua');
  const [kelasFilter, setKelasFilter] = useState<'Semua' | KelasSD>('Semua');
  const [statusFilter, setStatusFilter] = useState<'Semua' | Student['status']>('Semua');

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [certStudent, setCertStudent] = useState<Student | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (faseFilter !== 'Semua' && s.fase !== faseFilter) return false;
      if (kelasFilter !== 'Semua' && s.kelas !== kelasFilter) return false;
      if (statusFilter !== 'Semua' && s.status !== statusFilter) return false;
      if (q) {
        return (
          s.namaLengkap.toLowerCase().includes(q) ||
          s.nisn.includes(q) ||
          s.nis.toLowerCase().includes(q) ||
          s.rombel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [students, search, faseFilter, kelasFilter, statusFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setShowModal(true);
  };

  const openEdit = (s: Student) => {
    setEditingId(s.id);
    setForm({
      nis: s.nis,
      nisn: s.nisn,
      nik: s.nik || '',
      namaLengkap: s.namaLengkap,
      jenisKelamin: s.jenisKelamin,
      tempatLahir: s.tempatLahir || '',
      tanggalLahir: s.tanggalLahir,
      agama: s.agama,
      kelas: s.kelas,
      rombel: s.rombel,
      namaAyah: s.namaAyah || '',
      namaIbu: s.namaIbu || '',
      noHpOrtu: s.noHpOrtu || '',
      alamat: s.alamat || '',
      penerimaPip: s.penerimaPip,
      status: s.status,
    });
    setFormError(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (form.nis.trim().length < 2) {
      setFormError('NIS minimal 2 karakter.');
      return;
    }
    const nisnErr = validateNisn(form.nisn);
    if (nisnErr) {
      setFormError(nisnErr);
      return;
    }
    if (form.namaLengkap.trim().length < 2) {
      setFormError('Nama lengkap peserta didik wajib diisi.');
      return;
    }
    const dateErr = validateDateStr(form.tanggalLahir);
    if (dateErr) {
      setFormError(dateErr);
      return;
    }
    if (form.rombel.trim().length < 1) {
      setFormError('Rombel wajib diisi (contoh: 1A, 4B).');
      return;
    }

    setSaving(true);
    const fase = getFaseByKelas(form.kelas);
    const payload = stripEmptyOptional({
      ownerId: uid,
      nis: trimMax(form.nis, 20),
      nisn: trimMax(form.nisn, 10),
      nik: trimMax(form.nik, 16) || undefined,
      namaLengkap: trimMax(form.namaLengkap, 120),
      jenisKelamin: form.jenisKelamin,
      tempatLahir: trimMax(form.tempatLahir, 80) || undefined,
      tanggalLahir: trimMax(form.tanggalLahir, 20),
      agama: form.agama,
      kelas: form.kelas,
      rombel: trimMax(form.rombel, 10),
      fase,
      namaAyah: trimMax(form.namaAyah, 100) || undefined,
      namaIbu: trimMax(form.namaIbu, 100) || undefined,
      noHpOrtu: trimMax(form.noHpOrtu, 25) || undefined,
      alamat: trimMax(form.alamat, 250) || undefined,
      penerimaPip: Boolean(form.penerimaPip),
      status: form.status,
      updatedAt: serverTimestamp(),
    });

    try {
      if (editingId) {
        const { ownerId: _ignored, ...updateData } = payload;
        await updateDoc(doc(db, 'students', editingId), updateData);
      } else {
        await addDoc(collection(db, 'students'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      setShowModal(false);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, editingId ? OperationType.UPDATE : OperationType.CREATE, 'students');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s: Student) => {
    if (!window.confirm(`Hapus data siswa "${s.namaLengkap}" (NISN ${s.nisn})?`)) return;
    try {
      await deleteDoc(doc(db, 'students', s.id));
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `students/${s.id}`);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      'data-peserta-didik-dapodik.csv',
      ['NIS', 'NISN', 'NIK', 'Nama Lengkap', 'JK', 'Tempat Lahir', 'Tanggal Lahir', 'Agama', 'Kelas', 'Rombel', 'Fase', 'Nama Ayah', 'Nama Ibu', 'No HP Ortu', 'PIP', 'Status'],
      filtered.map((s) => [
        s.nis,
        s.nisn,
        s.nik || '',
        s.namaLengkap,
        s.jenisKelamin,
        s.tempatLahir || '',
        s.tanggalLahir,
        s.agama,
        s.kelas,
        s.rombel,
        s.fase,
        s.namaAyah || '',
        s.namaIbu || '',
        s.noHpOrtu || '',
        s.penerimaPip ? 'Ya' : 'Tidak',
        s.status,
      ]),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Data Induk Peserta Didik (Dapodik)</h2>
          <p className="text-sm text-slate-600">
            Kelola buku induk siswa SD, validasi NISN 10 digit, pemetaan Fase A/B/C, dan surat keterangan aktif.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Tambah Siswa</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama siswa, NISN, NIS, atau rombel..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['Semua', 'A', 'B', 'C'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFaseFilter(f)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  faseFilter === f
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f === 'Semua' ? 'Semua Fase' : `Fase ${f}`}
              </button>
            ))}
          </div>

          <select
            value={kelasFilter}
            onChange={(e) => setKelasFilter(e.target.value as 'Semua' | KelasSD)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700"
            aria-label="Filter Kelas"
          >
            <option value="Semua">Semua Kelas</option>
            {(['1', '2', '3', '4', '5', '6'] as const).map((k) => (
              <option key={k} value={k}>Kelas {k}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'Semua' | Student['status'])}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700"
            aria-label="Filter Status"
          >
            <option value="Semua">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Mutasi Keluar">Mutasi Keluar</option>
            <option value="Lulus">Lulus</option>
          </select>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-800">
              Belum ada data peserta didik yang sesuai filter.
            </p>
            <p className="text-xs text-slate-500">
              Tambahkan peserta didik baru atau ubah kata kunci pencarian Anda.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-900 text-white text-xs font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Siswa Pertama</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4">NIS / NISN</th>
                  <th className="py-3 px-4">Nama Lengkap</th>
                  <th className="py-3 px-4">JK</th>
                  <th className="py-3 px-4">Kelas · Fase</th>
                  <th className="py-3 px-4">Tanggal Lahir</th>
                  <th className="py-3 px-4">Orang Tua / Wali</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                      <div className="font-semibold text-slate-900">{s.nisn}</div>
                      <div className="text-slate-500">NIS {s.nis}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{s.namaLengkap}</div>
                      <div className="text-xs text-slate-500">
                        {s.agama}{s.penerimaPip ? ' · Penerima PIP' : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 font-mono text-xs">{s.jenisKelamin}</td>
                    <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                      <span className="font-medium text-slate-900">{s.rombel}</span>
                      <span className="text-slate-400"> · </span>
                      <span className="text-xs text-slate-600">Fase {s.fase}</span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {s.tempatLahir ? `${s.tempatLahir}, ` : ''}{formatDateId(s.tanggalLahir)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      <div>{s.namaAyah || s.namaIbu || '-'}</div>
                      {s.noHpOrtu && <div className="font-mono text-slate-500">{s.noHpOrtu}</div>}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      <span
                        className={
                          s.status === 'Aktif'
                            ? 'text-green-700'
                            : s.status === 'Lulus'
                              ? 'text-blue-800'
                              : 'text-amber-700'
                        }
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setCertStudent(s)}
                          title="Cetak Surat Keterangan Aktif"
                          className="p-1.5 text-slate-500 hover:text-blue-900 rounded-md hover:bg-slate-100 cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          title="Ubah Data Siswa"
                          className="p-1.5 text-slate-500 hover:text-blue-900 rounded-md hover:bg-slate-100 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(s)}
                          title="Hapus Data Siswa"
                          className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="text-base font-semibold text-slate-900">
                {editingId ? 'Ubah Data Peserta Didik' : 'Tambah Peserta Didik Baru'}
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">NIS *</label>
                  <input
                    type="text"
                    required
                    value={form.nis}
                    onChange={(e) => setForm({ ...form, nis: e.target.value })}
                    placeholder="260101"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">NISN (10 Digit) *</label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={form.nisn}
                    onChange={(e) => setForm({ ...form, nisn: e.target.value.replace(/\D/g, '') })}
                    placeholder="0194827101"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">NIK (16 Digit)</label>
                  <input
                    type="text"
                    maxLength={16}
                    value={form.nik}
                    onChange={(e) => setForm({ ...form, nik: e.target.value.replace(/\D/g, '') })}
                    placeholder="317401..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap *</label>
                  <input
                    type="text"
                    required
                    value={form.namaLengkap}
                    onChange={(e) => setForm({ ...form, namaLengkap: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Kelamin *</label>
                  <select
                    value={form.jenisKelamin}
                    onChange={(e) => setForm({ ...form, jenisKelamin: e.target.value as 'L' | 'P' })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="L">Laki-laki (L)</option>
                    <option value="P">Perempuan (P)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tempat Lahir</label>
                  <input
                    type="text"
                    value={form.tempatLahir}
                    onChange={(e) => setForm({ ...form, tempatLahir: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Lahir *</label>
                  <input
                    type="date"
                    required
                    value={form.tanggalLahir}
                    onChange={(e) => setForm({ ...form, tanggalLahir: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Agama *</label>
                  <select
                    value={form.agama}
                    onChange={(e) => setForm({ ...form, agama: e.target.value as Student['agama'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Khonghucu'] as const).map((ag) => (
                      <option key={ag} value={ag}>{ag}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kelas (Fase Otomatis) *</label>
                  <select
                    value={form.kelas}
                    onChange={(e) => {
                      const k = e.target.value as KelasSD;
                      setForm({ ...form, kelas: k, rombel: `${k}A` });
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(['1', '2', '3', '4', '5', '6'] as const).map((k) => (
                      <option key={k} value={k}>Kelas {k} (Fase {getFaseByKelas(k)})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Rombel *</label>
                  <input
                    type="text"
                    required
                    value={form.rombel}
                    onChange={(e) => setForm({ ...form, rombel: e.target.value })}
                    placeholder="1A"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status Siswa *</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as Student['status'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Mutasi Keluar">Mutasi Keluar</option>
                    <option value="Lulus">Lulus</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nama Ayah</label>
                  <input
                    type="text"
                    value={form.namaAyah}
                    onChange={(e) => setForm({ ...form, namaAyah: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nama Ibu</label>
                  <input
                    type="text"
                    value={form.namaIbu}
                    onChange={(e) => setForm({ ...form, namaIbu: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">No. HP / WA Orang Tua</label>
                  <input
                    type="text"
                    value={form.noHpOrtu}
                    onChange={(e) => setForm({ ...form, noHpOrtu: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Alamat Tempat Tinggal</label>
                <input
                  type="text"
                  value={form.alamat}
                  onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.penerimaPip}
                  onChange={(e) => setForm({ ...form, penerimaPip: e.target.checked })}
                  className="rounded border-slate-300 text-blue-900"
                />
                <span>Terdaftar sebagai Penerima Program Indonesia Pintar (PIP / KIP)</span>
              </label>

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
                  {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Siswa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {certStudent && (
        <PrintStudentCertificateModal
          student={certStudent}
          profile={profile}
          onClose={() => setCertStudent(null)}
        />
      )}
    </div>
  );
}
