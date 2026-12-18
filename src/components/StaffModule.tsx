import { useMemo, useState, type FormEvent } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Download, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { StaffMember } from '../types/school';
import { downloadCsv } from '../utils/format';
import { stripEmptyOptional, trimMax } from '../utils/validation';

interface StaffModuleProps {
  uid: string;
  staff: StaffMember[];
  onRefresh: () => Promise<void>;
}

const JABATAN_LIST: StaffMember['jabatan'][] = [
  'Kepala Sekolah',
  'Guru Kelas',
  'Guru PAI',
  'Guru PJOK',
  'Guru Bahasa Inggris',
  'Tenaga Administrasi',
  'Operator Dapodik',
  'Pustakawan',
  'Penjaga Sekolah',
];

const EMPTY_STAFF = {
  namaLengkap: '',
  nip: '',
  nuptk: '',
  jenisKelamin: 'P' as 'L' | 'P',
  jabatan: 'Guru Kelas' as StaffMember['jabatan'],
  statusKepegawaian: 'PPPK' as StaffMember['statusKepegawaian'],
  pangkatGolongan: '',
  pendidikanTerakhir: 'S1 PGSD',
  sertifikasi: true,
  jtmPerMinggu: 24,
  waliKelas: '',
  noHp: '',
  statusAktif: 'Aktif' as StaffMember['statusAktif'],
};

export function StaffModule({ uid, staff, onRefresh }: StaffModuleProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | StaffMember['statusKepegawaian']>('Semua');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_STAFF);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((g) => {
      if (statusFilter !== 'Semua' && g.statusKepegawaian !== statusFilter) return false;
      if (q) {
        return (
          g.namaLengkap.toLowerCase().includes(q) ||
          (g.nip || '').toLowerCase().includes(q) ||
          (g.nuptk || '').toLowerCase().includes(q) ||
          g.jabatan.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [staff, search, statusFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_STAFF);
    setFormError(null);
    setShowModal(true);
  };

  const openEdit = (g: StaffMember) => {
    setEditingId(g.id);
    setForm({
      namaLengkap: g.namaLengkap,
      nip: g.nip || '',
      nuptk: g.nuptk || '',
      jenisKelamin: g.jenisKelamin,
      jabatan: g.jabatan,
      statusKepegawaian: g.statusKepegawaian,
      pangkatGolongan: g.pangkatGolongan || '',
      pendidikanTerakhir: g.pendidikanTerakhir || '',
      sertifikasi: g.sertifikasi,
      jtmPerMinggu: g.jtmPerMinggu,
      waliKelas: g.waliKelas || '',
      noHp: g.noHp || '',
      statusAktif: g.statusAktif,
    });
    setFormError(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (form.namaLengkap.trim().length < 2) {
      setFormError('Nama lengkap GTK wajib diisi.');
      return;
    }
    const jtm = Number(form.jtmPerMinggu);
    if (Number.isNaN(jtm) || jtm < 0 || jtm > 48) {
      setFormError('JTM per minggu harus antara 0 sampai 48 jam.');
      return;
    }

    setSaving(true);
    const payload = stripEmptyOptional({
      ownerId: uid,
      namaLengkap: trimMax(form.namaLengkap, 120),
      nip: trimMax(form.nip, 30) || undefined,
      nuptk: trimMax(form.nuptk, 20) || undefined,
      jenisKelamin: form.jenisKelamin,
      jabatan: form.jabatan,
      statusKepegawaian: form.statusKepegawaian,
      pangkatGolongan: trimMax(form.pangkatGolongan, 40) || undefined,
      pendidikanTerakhir: trimMax(form.pendidikanTerakhir, 30) || undefined,
      sertifikasi: Boolean(form.sertifikasi),
      jtmPerMinggu: jtm,
      waliKelas: trimMax(form.waliKelas, 15) || undefined,
      noHp: trimMax(form.noHp, 25) || undefined,
      statusAktif: form.statusAktif,
      updatedAt: serverTimestamp(),
    });

    try {
      if (editingId) {
        const { ownerId: _ignored, ...updateData } = payload;
        await updateDoc(doc(db, 'staff', editingId), updateData);
      } else {
        await addDoc(collection(db, 'staff'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      setShowModal(false);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, editingId ? OperationType.UPDATE : OperationType.CREATE, 'staff');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (g: StaffMember) => {
    if (!window.confirm(`Hapus data GTK "${g.namaLengkap}"?`)) return;
    try {
      await deleteDoc(doc(db, 'staff', g.id));
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `staff/${g.id}`);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      'data-gtk-sekolah.csv',
      ['Nama Lengkap', 'NIP', 'NUPTK', 'JK', 'Jabatan', 'Status Kepegawaian', 'Golongan', 'Pendidikan', 'Sertifikasi', 'JTM/Minggu', 'Wali Kelas', 'Status Aktif'],
      filtered.map((g) => [
        g.namaLengkap,
        g.nip || '-',
        g.nuptk || '-',
        g.jenisKelamin,
        g.jabatan,
        g.statusKepegawaian,
        g.pangkatGolongan || '-',
        g.pendidikanTerakhir || '-',
        g.sertifikasi ? 'Ya' : 'Belum',
        g.jtmPerMinggu,
        g.waliKelas || '-',
        g.statusAktif,
      ]),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Pendidik & Tenaga Kependidikan (GTK)</h2>
          <p className="text-sm text-slate-600">
            Data kepegawaian PNS/PPPK/Honorer, NUPTK, sertifikasi pendidik, dan pemenuhan beban mengajar (24 JTM).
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
            <span>Tambah GTK</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, NIP, NUPTK, atau jabatan..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(['Semua', 'PNS', 'PPPK', 'GTT/Honorer', 'PTT'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-800">Belum ada data GTK.</p>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-900 text-white text-xs font-medium rounded-lg hover:bg-blue-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah GTK Pertama</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4">Nama & NIP / NUPTK</th>
                  <th className="py-3 px-4">Jabatan & Wali Kelas</th>
                  <th className="py-3 px-4">Kepegawaian</th>
                  <th className="py-3 px-4">Sertifikasi</th>
                  <th className="py-3 px-4 text-right">Beban JTM</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((g) => {
                  const isTeacher = g.jabatan.startsWith('Guru') || g.jabatan === 'Kepala Sekolah';
                  return (
                    <tr key={g.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{g.namaLengkap}</div>
                        <div className="text-xs font-mono text-slate-500 tabular-nums">
                          NIP: {g.nip || '-'} · NUPTK: {g.nuptk || '-'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-800 font-medium">{g.jabatan}</div>
                        <div className="text-xs text-slate-500">
                          {g.waliKelas && g.waliKelas !== '-' ? `Wali Kelas ${g.waliKelas}` : g.pendidikanTerakhir || '-'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-medium text-slate-800">{g.statusKepegawaian}</div>
                        <div className="text-slate-500">{g.pangkatGolongan || '-'}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className={g.sertifikasi ? 'text-green-700 font-medium' : 'text-slate-500'}>
                          {g.sertifikasi ? 'Sudah Sertifikasi' : 'Belum Sertifikasi'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                        <div className="font-semibold text-slate-900">{g.jtmPerMinggu} JTM</div>
                        {isTeacher && (
                          <div className={g.jtmPerMinggu >= 24 ? 'text-green-700' : 'text-amber-700'}>
                            {g.jtmPerMinggu >= 24 ? 'Linear (>=24)' : 'Kurang (<24)'}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium">
                        <span className={g.statusAktif === 'Aktif' ? 'text-green-700' : 'text-amber-700'}>
                          {g.statusAktif}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(g)}
                            className="p-1.5 text-slate-500 hover:text-blue-900 rounded-md hover:bg-slate-100 cursor-pointer"
                            title="Edit GTK"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(g)}
                            className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50 cursor-pointer"
                            title="Hapus GTK"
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
                {editingId ? 'Ubah Data GTK' : 'Tambah Pendidik / Tendik'}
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
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap & Gelar *</label>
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
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">NIP / NI PPPK</label>
                  <input
                    type="text"
                    value={form.nip}
                    onChange={(e) => setForm({ ...form, nip: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">NUPTK</label>
                  <input
                    type="text"
                    value={form.nuptk}
                    onChange={(e) => setForm({ ...form, nuptk: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jabatan *</label>
                  <select
                    value={form.jabatan}
                    onChange={(e) => setForm({ ...form, jabatan: e.target.value as StaffMember['jabatan'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {JABATAN_LIST.map((jb) => (
                      <option key={jb} value={jb}>{jb}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status Kepegawaian *</label>
                  <select
                    value={form.statusKepegawaian}
                    onChange={(e) => setForm({ ...form, statusKepegawaian: e.target.value as StaffMember['statusKepegawaian'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(['PNS', 'PPPK', 'GTT/Honorer', 'PTT'] as const).map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Pangkat / Golongan</label>
                  <input
                    type="text"
                    value={form.pangkatGolongan}
                    onChange={(e) => setForm({ ...form, pangkatGolongan: e.target.value })}
                    placeholder="Penata / III-c"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Pendidikan</label>
                  <input
                    type="text"
                    value={form.pendidikanTerakhir}
                    onChange={(e) => setForm({ ...form, pendidikanTerakhir: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">JTM / Minggu *</label>
                  <input
                    type="number"
                    min={0}
                    max={48}
                    required
                    value={form.jtmPerMinggu}
                    onChange={(e) => setForm({ ...form, jtmPerMinggu: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Wali Kelas</label>
                  <input
                    type="text"
                    value={form.waliKelas}
                    onChange={(e) => setForm({ ...form, waliKelas: e.target.value })}
                    placeholder="6A / -"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status Aktif *</label>
                  <select
                    value={form.statusAktif}
                    onChange={(e) => setForm({ ...form, statusAktif: e.target.value as StaffMember['statusAktif'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Cuti">Cuti</option>
                    <option value="Mutasi/Pensiun">Mutasi/Pensiun</option>
                  </select>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.sertifikasi}
                  onChange={(e) => setForm({ ...form, sertifikasi: e.target.checked })}
                  className="rounded border-slate-300 text-blue-900"
                />
                <span>Memiliki Sertifikat Pendidik (Serdik / NRG)</span>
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
                  {saving ? 'Menyimpan...' : 'Simpan Data GTK'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
