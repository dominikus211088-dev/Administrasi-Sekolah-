import { useMemo, useState, type FormEvent } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Letter } from '../types/school';
import { formatDateId, getTodayIso } from '../utils/format';
import { stripEmptyOptional, trimMax, validateDateStr } from '../utils/validation';

interface LettersModuleProps {
  uid: string;
  isAdminUser: boolean;
  letters: Letter[];
  onRefresh: () => Promise<void>;
}

export function LettersModule({ uid, isAdminUser, letters, onRefresh }: LettersModuleProps) {
  const [search, setSearch] = useState('');
  const [arahFilter, setArahFilter] = useState<'Semua' | 'Surat Masuk' | 'Surat Keluar'>('Semua');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [arah, setArah] = useState<Letter['arah']>('Surat Masuk');
  const [nomorSurat, setNomorSurat] = useState('');
  const [tanggalSurat, setTanggalSurat] = useState(getTodayIso());
  const [klasifikasi, setKlasifikasi] = useState<Letter['klasifikasi']>('Undangan Dinas');
  const [pengirimTujuan, setPengirimTujuan] = useState('');
  const [perihal, setPerihal] = useState('');
  const [sifat, setSifat] = useState<Letter['sifat']>('Biasa');
  const [statusDisposisi, setStatusDisposisi] = useState<Letter['statusDisposisi']>('Menunggu Disposisi');
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return letters.filter((l) => {
      if (arahFilter !== 'Semua' && l.arah !== arahFilter) return false;
      if (q) {
        return (
          l.nomorSurat.toLowerCase().includes(q) ||
          l.perihal.toLowerCase().includes(q) ||
          l.pengirimTujuan.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [letters, search, arahFilter]);

  const openCreate = () => {
    setEditingId(null);
    setArah('Surat Masuk');
    setNomorSurat('');
    setTanggalSurat(getTodayIso());
    setKlasifikasi('Undangan Dinas');
    setPengirimTujuan('');
    setPerihal('');
    setSifat('Biasa');
    setStatusDisposisi('Menunggu Disposisi');
    setCatatan('');
    setFormError(null);
    setShowModal(true);
  };

  const openEdit = (l: Letter) => {
    setEditingId(l.id);
    setArah(l.arah);
    setNomorSurat(l.nomorSurat);
    setTanggalSurat(l.tanggalSurat);
    setKlasifikasi(l.klasifikasi);
    setPengirimTujuan(l.pengirimTujuan);
    setPerihal(l.perihal);
    setSifat(l.sifat);
    setStatusDisposisi(l.statusDisposisi);
    setCatatan(l.catatan || '');
    setFormError(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (nomorSurat.trim().length < 3) {
      setFormError('Nomor surat minimal 3 karakter.');
      return;
    }
    const dateErr = validateDateStr(tanggalSurat);
    if (dateErr) {
      setFormError(dateErr);
      return;
    }
    if (pengirimTujuan.trim().length < 2 || perihal.trim().length < 3) {
      setFormError('Pengirim/Tujuan dan Perihal wajib diisi lengkap.');
      return;
    }

    setSaving(true);
    const payload = stripEmptyOptional({
      ownerId: uid,
      arah,
      nomorSurat: trimMax(nomorSurat, 80),
      tanggalSurat: trimMax(tanggalSurat, 20),
      klasifikasi,
      pengirimTujuan: trimMax(pengirimTujuan, 140),
      perihal: trimMax(perihal, 250),
      sifat,
      statusDisposisi,
      catatan: trimMax(catatan, 300) || undefined,
      updatedAt: serverTimestamp(),
    });

    try {
      if (editingId) {
        const { ownerId: _ignored, ...updateData } = payload;
        await updateDoc(doc(db, 'letters', editingId), updateData);
      } else {
        await addDoc(collection(db, 'letters'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      setShowModal(false);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, editingId ? OperationType.UPDATE : OperationType.CREATE, 'letters');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (l: Letter) => {
    if (!window.confirm(`Hapus agenda surat "${l.nomorSurat}"?`)) return;
    try {
      await deleteDoc(doc(db, 'letters', l.id));
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `letters/${l.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Tata Usaha & Agenda Persuratan Dinas</h2>
          <p className="text-sm text-slate-600">
            Pencatatan buku agenda surat masuk, surat keluar, klasifikasi tata naskah dinas, dan disposisi kepala sekolah.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-sm font-medium rounded-lg cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Catat Surat</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor surat, perihal, atau instansi..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['Semua', 'Surat Masuk', 'Surat Keluar'] as const).map((ar) => (
            <button
              key={ar}
              type="button"
              onClick={() => setArahFilter(ar)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                arahFilter === ar ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {ar}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada agenda surat yang tercatat.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4">Nomor & Tanggal Surat</th>
                  <th className="py-3 px-4">Arah · Klasifikasi</th>
                  <th className="py-3 px-4">Pengirim / Tujuan & Perihal</th>
                  <th className="py-3 px-4">Disposisi</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((l) => {
                  const locked = l.statusDisposisi === 'Diarsipkan' && !isAdminUser;
                  return (
                    <tr key={l.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono text-xs font-semibold text-slate-900">{l.nomorSurat}</div>
                        <div className="text-xs text-slate-500 tabular-nums">{formatDateId(l.tanggalSurat)}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-medium text-slate-900">{l.arah}</div>
                        <div className="text-slate-500">{l.klasifikasi} · {l.sifat}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{l.perihal}</div>
                        <div className="text-xs text-slate-500">{l.pengirimTujuan}</div>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            l.statusDisposisi === 'Diarsipkan'
                              ? 'text-green-700'
                              : l.statusDisposisi === 'Ditindaklanjuti'
                                ? 'text-blue-800'
                                : 'text-amber-700'
                          }
                        >
                          {l.statusDisposisi}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => openEdit(l)}
                            title={locked ? 'Surat diarsipkan terkunci' : 'Edit Surat'}
                            className="p-1.5 text-slate-500 hover:text-blue-900 disabled:opacity-40 rounded-md hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(l)}
                            title="Hapus Surat"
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
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="text-base font-semibold text-slate-900">
                {editingId ? 'Ubah Agenda Surat' : 'Catat Agenda Surat Dinas'}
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Agenda *</label>
                  <select
                    value={arah}
                    onChange={(e) => setArah(e.target.value as Letter['arah'])}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Surat Masuk">Surat Masuk</option>
                    <option value="Surat Keluar">Surat Keluar</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Surat *</label>
                  <input
                    type="date"
                    required
                    value={tanggalSurat}
                    onChange={(e) => setTanggalSurat(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nomor Surat *</label>
                  <input
                    type="text"
                    required
                    value={nomorSurat}
                    onChange={(e) => setNomorSurat(e.target.value)}
                    placeholder="421.2/045/SDN01/2026"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Klasifikasi *</label>
                  <select
                    value={klasifikasi}
                    onChange={(e) => setKlasifikasi(e.target.value as Letter['klasifikasi'])}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(['Undangan Dinas', 'Edaran', 'Surat Tugas', 'Surat Keterangan Siswa', 'Surat Mutasi', 'Laporan BOSP', 'Lainnya'] as const).map((k) => (
                      <option key={k} value={k}>{k}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {arah === 'Surat Masuk' ? 'Instansi Pengirim *' : 'Tujuan Surat *'}
                </label>
                <input
                  type="text"
                  required
                  value={pengirimTujuan}
                  onChange={(e) => setPengirimTujuan(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Perihal *</label>
                <input
                  type="text"
                  required
                  value={perihal}
                  onChange={(e) => setPerihal(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Sifat Surat *</label>
                  <select
                    value={sifat}
                    onChange={(e) => setSifat(e.target.value as Letter['sifat'])}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Biasa">Biasa</option>
                    <option value="Penting">Penting</option>
                    <option value="Segera">Segera</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status Disposisi *</label>
                  <select
                    value={statusDisposisi}
                    onChange={(e) => setStatusDisposisi(e.target.value as Letter['statusDisposisi'])}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Menunggu Disposisi">Menunggu Disposisi</option>
                    <option value="Ditindaklanjuti">Ditindaklanjuti</option>
                    <option value="Diarsipkan">Diarsipkan</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Catatan Disposisi</label>
                <input
                  type="text"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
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
                  {saving ? 'Menyimpan...' : 'Simpan Agenda'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
