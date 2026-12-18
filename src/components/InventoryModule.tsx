import { useMemo, useState, type FormEvent } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Download, Pencil, Plus, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { InventoryItem } from '../types/school';
import { downloadCsv, formatRupiah } from '../utils/format';
import { trimMax } from '../utils/validation';

interface InventoryModuleProps {
  uid: string;
  items: InventoryItem[];
  onRefresh: () => Promise<void>;
}

export function InventoryModule({ uid, items, onRefresh }: InventoryModuleProps) {
  const [kondisiFilter, setKondisiFilter] = useState<'Semua' | InventoryItem['kondisi']>('Semua');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [kodeBarang, setKodeBarang] = useState('');
  const [namaBarang, setNamaBarang] = useState('');
  const [kategori, setKategori] = useState<InventoryItem['kategori']>('Meubelair');
  const [lokasiRuang, setLokasiRuang] = useState('Ruang Kelas 1A');
  const [tahunPerolehan, setTahunPerolehan] = useState('2026');
  const [sumberDana, setSumberDana] = useState<InventoryItem['sumberDana']>('BOS Reguler');
  const [jumlah, setJumlah] = useState(1);
  const [satuan, setSatuan] = useState('Unit');
  const [kondisi, setKondisi] = useState<InventoryItem['kondisi']>('Baik');
  const [nilaiPerolehan, setNilaiPerolehan] = useState(1000000);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return items.filter((i) => (kondisiFilter === 'Semua' ? true : i.kondisi === kondisiFilter));
  }, [items, kondisiFilter]);

  const totalNilai = useMemo(() => filtered.reduce((s, i) => s + i.nilaiPerolehan, 0), [filtered]);

  const openCreate = () => {
    setEditingId(null);
    setKodeBarang('');
    setNamaBarang('');
    setKategori('Meubelair');
    setLokasiRuang('Ruang Kelas 1A');
    setTahunPerolehan('2026');
    setSumberDana('BOS Reguler');
    setJumlah(1);
    setSatuan('Unit');
    setKondisi('Baik');
    setNilaiPerolehan(1000000);
    setFormError(null);
    setShowModal(true);
  };

  const openEdit = (item: InventoryItem) => {
    setEditingId(item.id);
    setKodeBarang(item.kodeBarang);
    setNamaBarang(item.namaBarang);
    setKategori(item.kategori);
    setLokasiRuang(item.lokasiRuang);
    setTahunPerolehan(item.tahunPerolehan);
    setSumberDana(item.sumberDana);
    setJumlah(item.jumlah);
    setSatuan(item.satuan);
    setKondisi(item.kondisi);
    setNilaiPerolehan(item.nilaiPerolehan);
    setFormError(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (kodeBarang.trim().length < 2 || namaBarang.trim().length < 2) {
      setFormError('Kode barang dan nama barang wajib diisi.');
      return;
    }

    setSaving(true);
    const payload = {
      ownerId: uid,
      kodeBarang: trimMax(kodeBarang, 40),
      namaBarang: trimMax(namaBarang, 140),
      kategori,
      lokasiRuang: trimMax(lokasiRuang, 80),
      tahunPerolehan: trimMax(tahunPerolehan, 10),
      sumberDana,
      jumlah: Math.max(0, Number(jumlah) || 0),
      satuan: trimMax(satuan, 20),
      kondisi,
      nilaiPerolehan: Math.max(0, Number(nilaiPerolehan) || 0),
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingId) {
        const { ownerId: _ignored, ...updateData } = payload;
        await updateDoc(doc(db, 'inventory', editingId), updateData);
      } else {
        await addDoc(collection(db, 'inventory'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      setShowModal(false);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, editingId ? OperationType.UPDATE : OperationType.CREATE, 'inventory');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: InventoryItem) => {
    if (!window.confirm(`Hapus barang inventaris "${item.namaBarang}"?`)) return;
    try {
      await deleteDoc(doc(db, 'inventory', item.id));
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `inventory/${item.id}`);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      'kib-sarpras-sekolah.csv',
      ['Kode Barang', 'Nama Barang', 'Kategori', 'Lokasi Ruang', 'Tahun', 'Sumber Dana', 'Jumlah', 'Satuan', 'Kondisi', 'Nilai Perolehan'],
      filtered.map((i) => [
        i.kodeBarang,
        i.namaBarang,
        i.kategori,
        i.lokasiRuang,
        i.tahunPerolehan,
        i.sumberDana,
        i.jumlah,
        i.satuan,
        i.kondisi,
        i.nilaiPerolehan,
      ]),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Sarana & Prasarana (KIB Aset Sekolah)</h2>
          <p className="text-sm text-slate-600">
            Inventarisasi barang dan ruang SD sesuai Permendikbudristek No. 22 Tahun 2023 tentang Standar Sarpras.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-sm font-medium rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>Ekspor KIB</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-sm font-medium rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Tambah Aset</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['Semua', 'Baik', 'Rusak Ringan', 'Rusak Berat'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKondisiFilter(k)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                kondisiFilter === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {k}
            </button>
          ))}
        </div>

        <p className="text-xs text-slate-600 tabular-nums">
          Total Nilai Aset Tercatat: <strong className="text-slate-900 font-mono">{formatRupiah(totalNilai)}</strong>
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada aset sarana prasarana yang tercatat.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4">Kode & Nama Barang</th>
                  <th className="py-3 px-4">Kategori · Lokasi</th>
                  <th className="py-3 px-4">Perolehan</th>
                  <th className="py-3 px-4 text-right">Volume</th>
                  <th className="py-3 px-4">Kondisi</th>
                  <th className="py-3 px-4 text-right">Nilai Aset</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{item.namaBarang}</div>
                      <div className="text-xs font-mono text-slate-500">{item.kodeBarang}</div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="font-medium text-slate-800">{item.kategori}</div>
                      <div className="text-slate-500">{item.lokasiRuang}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      <span className="font-mono tabular-nums">{item.tahunPerolehan}</span> · {item.sumberDana}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-800">
                      {item.jumlah} {item.satuan}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      <span
                        className={
                          item.kondisi === 'Baik'
                            ? 'text-green-700'
                            : item.kondisi === 'Rusak Ringan'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }
                      >
                        {item.kondisi}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {formatRupiah(item.nilaiPerolehan)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="p-1.5 text-slate-500 hover:text-blue-900 rounded-md hover:bg-slate-100 cursor-pointer"
                          title="Edit Aset"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50 cursor-pointer"
                          title="Hapus Aset"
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

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="text-base font-semibold text-slate-900">
                {editingId ? 'Ubah Aset Sarpras' : 'Tambah Barang Inventaris'}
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kode Barang *</label>
                  <input
                    type="text"
                    required
                    value={kodeBarang}
                    onChange={(e) => setKodeBarang(e.target.value)}
                    placeholder="KIB-B-020"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nama Barang / Aset *</label>
                  <input
                    type="text"
                    required
                    value={namaBarang}
                    onChange={(e) => setNamaBarang(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kategori *</label>
                  <select
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value as InventoryItem['kategori'])}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(['Meubelair', 'TIK & Elektronik', 'Buku & Perpustakaan', 'Alat Peraga Edukatif', 'Olahraga & UKS', 'Bangunan & Ruang'] as const).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Lokasi Ruangan *</label>
                  <input
                    type="text"
                    required
                    value={lokasiRuang}
                    onChange={(e) => setLokasiRuang(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tahun *</label>
                  <input
                    type="text"
                    required
                    value={tahunPerolehan}
                    onChange={(e) => setTahunPerolehan(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Sumber Dana *</label>
                  <select
                    value={sumberDana}
                    onChange={(e) => setSumberDana(e.target.value as InventoryItem['sumberDana'])}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="BOS Reguler">BOS Reguler</option>
                    <option value="APBD/DAK">APBD/DAK</option>
                    <option value="Hibah/Komite">Hibah/Komite</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kondisi *</label>
                  <select
                    value={kondisi}
                    onChange={(e) => setKondisi(e.target.value as InventoryItem['kondisi'])}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Baik">Baik</option>
                    <option value="Rusak Ringan">Rusak Ringan</option>
                    <option value="Rusak Berat">Rusak Berat</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jumlah *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={jumlah}
                    onChange={(e) => setJumlah(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Satuan *</label>
                  <input
                    type="text"
                    required
                    value={satuan}
                    onChange={(e) => setSatuan(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nilai Perolehan (Rp) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={nilaiPerolehan}
                    onChange={(e) => setNilaiPerolehan(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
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
                  {saving ? 'Menyimpan...' : 'Simpan Aset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
