import { useMemo, useState, type FormEvent } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Download, Pencil, Plus, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { KOMPONEN_BOSP, STANDAR_SNP, type BosTransaction } from '../types/school';
import { downloadCsv, formatDateId, formatRupiah, getTodayIso } from '../utils/format';
import { trimMax, validateDateStr } from '../utils/validation';

interface BosModuleProps {
  uid: string;
  isAdminUser: boolean;
  transactions: BosTransaction[];
  onRefresh: () => Promise<void>;
}

export function BosModule({ uid, isAdminUser, transactions, onRefresh }: BosModuleProps) {
  const [jenisFilter, setJenisFilter] = useState<'Semua' | 'Pemasukan' | 'Pengeluaran'>('Semua');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [tanggal, setTanggal] = useState(getTodayIso());
  const [noBukti, setNoBukti] = useState('');
  const [jenis, setJenis] = useState<'Pemasukan' | 'Pengeluaran'>('Pengeluaran');
  const [sumberDana, setSumberDana] = useState<BosTransaction['sumberDana']>('BOS Reguler');
  const [komponenBosp, setKomponenBosp] = useState(KOMPONEN_BOSP[2]);
  const [standarSnp, setStandarSnp] = useState(STANDAR_SNP[1]);
  const [uraian, setUraian] = useState('');
  const [nominal, setNominal] = useState(500000);
  const [statusSpj, setStatusSpj] = useState<BosTransaction['statusSpj']>('Draft SPJ');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const summary = useMemo(() => {
    const masuk = transactions.filter((t) => t.jenis === 'Pemasukan').reduce((s, t) => s + t.nominal, 0);
    const keluar = transactions.filter((t) => t.jenis === 'Pengeluaran').reduce((s, t) => s + t.nominal, 0);
    return { masuk, keluar, saldo: masuk - keluar };
  }, [transactions]);

  const filtered = useMemo(() => {
    return transactions.filter((t) => (jenisFilter === 'Semua' ? true : t.jenis === jenisFilter));
  }, [transactions, jenisFilter]);

  const openCreate = () => {
    setEditingId(null);
    setTanggal(getTodayIso());
    setNoBukti('');
    setJenis('Pengeluaran');
    setSumberDana('BOS Reguler');
    setKomponenBosp(KOMPONEN_BOSP[2]);
    setStandarSnp(STANDAR_SNP[1]);
    setUraian('');
    setNominal(500000);
    setStatusSpj('Draft SPJ');
    setFormError(null);
    setShowModal(true);
  };

  const openEdit = (t: BosTransaction) => {
    setEditingId(t.id);
    setTanggal(t.tanggal);
    setNoBukti(t.noBukti);
    setJenis(t.jenis);
    setSumberDana(t.sumberDana);
    setKomponenBosp(t.komponenBosp);
    setStandarSnp(t.standarSnp);
    setUraian(t.uraian);
    setNominal(t.nominal);
    setStatusSpj(t.statusSpj);
    setFormError(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const dateErr = validateDateStr(tanggal);
    if (dateErr) {
      setFormError(dateErr);
      return;
    }
    if (noBukti.trim().length < 2) {
      setFormError('Nomor bukti / kuitansi wajib diisi.');
      return;
    }
    if (uraian.trim().length < 3) {
      setFormError('Uraian transaksi minimal 3 karakter.');
      return;
    }
    const amt = Number(nominal);
    if (Number.isNaN(amt) || amt <= 0) {
      setFormError('Nominal wajib lebih besar dari Rp 0.');
      return;
    }

    setSaving(true);
    const payload = {
      ownerId: uid,
      tanggal: trimMax(tanggal, 20),
      noBukti: trimMax(noBukti, 40),
      jenis,
      sumberDana,
      komponenBosp: trimMax(komponenBosp, 120),
      standarSnp: trimMax(standarSnp, 80),
      uraian: trimMax(uraian, 250),
      nominal: amt,
      statusSpj,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingId) {
        const { ownerId: _ignored, ...updateData } = payload;
        await updateDoc(doc(db, 'bosTransactions', editingId), updateData);
      } else {
        await addDoc(collection(db, 'bosTransactions'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      setShowModal(false);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, editingId ? OperationType.UPDATE : OperationType.CREATE, 'bosTransactions');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t: BosTransaction) => {
    if (!window.confirm(`Hapus transaksi BKU "${t.noBukti}"?`)) return;
    try {
      await deleteDoc(doc(db, 'bosTransactions', t.id));
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `bosTransactions/${t.id}`);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      'bku-dana-bosp-sekolah.csv',
      ['Tanggal', 'No Bukti', 'Jenis', 'Sumber Dana', 'Komponen BOSP', 'Standar SNP', 'Uraian', 'Nominal (IDR)', 'Status SPJ'],
      filtered.map((t) => [
        t.tanggal,
        t.noBukti,
        t.jenis,
        t.sumberDana,
        t.komponenBosp,
        t.standarSnp,
        t.uraian,
        t.nominal,
        t.statusSpj,
      ]),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Keuangan Sekolah — BOSP & RKAS</h2>
          <p className="text-sm text-slate-600">
            Buku Kas Umum (BKU) pengelolaan Dana BOSP berdasarkan 8 Standar Nasional Pendidikan dan Juknis BOSP terbaru.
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
            <span>Ekspor BKU CSV</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-sm font-medium rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Catat Transaksi</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Penerimaan BOSP</p>
          <p className="text-xl font-bold text-green-700 tabular-nums mt-1">{formatRupiah(summary.masuk)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Belanja / Realisasi</p>
          <p className="text-xl font-bold text-slate-900 tabular-nums mt-1">{formatRupiah(summary.keluar)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Saldo Kas Tersedia</p>
          <p className={`text-xl font-bold tabular-nums mt-1 ${summary.saldo >= 0 ? 'text-blue-900' : 'text-red-700'}`}>
            {formatRupiah(summary.saldo)}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {(['Semua', 'Pemasukan', 'Pengeluaran'] as const).map((j) => (
            <button
              key={j}
              type="button"
              onClick={() => setJenisFilter(j)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                jenisFilter === j ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {j}
            </button>
          ))}
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada transaksi Buku Kas Umum BOSP.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4">Tanggal & No. Bukti</th>
                  <th className="py-3 px-4">Uraian & Sumber Dana</th>
                  <th className="py-3 px-4">Komponen BOSP · SNP</th>
                  <th className="py-3 px-4">SPJ</th>
                  <th className="py-3 px-4 text-right">Nominal</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((t) => {
                  const locked = t.statusSpj === 'Terverifikasi' && !isAdminUser;
                  return (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono text-xs font-semibold text-slate-900">{t.noBukti}</div>
                        <div className="text-xs text-slate-500 tabular-nums">{formatDateId(t.tanggal)}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{t.uraian}</div>
                        <div className="text-xs text-slate-500">{t.jenis} · {t.sumberDana}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <div className="font-medium text-slate-800">{t.komponenBosp}</div>
                        <div>{t.standarSnp}</div>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        <span className={t.statusSpj === 'Terverifikasi' ? 'text-green-700' : 'text-amber-700'}>
                          {t.statusSpj}
                        </span>
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          t.jenis === 'Pemasukan' ? 'text-green-700' : 'text-slate-900'
                        }`}
                      >
                        {t.jenis === 'Pemasukan' ? '+' : '-'}{formatRupiah(t.nominal)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => openEdit(t)}
                            title={locked ? 'SPJ Terverifikasi terkunci' : 'Edit Transaksi'}
                            className="p-1.5 text-slate-500 hover:text-blue-900 disabled:opacity-40 rounded-md hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(t)}
                            title="Hapus Transaksi"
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
                {editingId ? 'Ubah Transaksi BOSP' : 'Catat Transaksi BKU BOSP'}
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal *</label>
                  <input
                    type="date"
                    required
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nomor Bukti / Kuitansi *</label>
                  <input
                    type="text"
                    required
                    value={noBukti}
                    onChange={(e) => setNoBukti(e.target.value)}
                    placeholder="BKK-016/BOSP/2026"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jenis *</label>
                  <select
                    value={jenis}
                    onChange={(e) => setJenis(e.target.value as 'Pemasukan' | 'Pengeluaran')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Pengeluaran">Pengeluaran</option>
                    <option value="Pemasukan">Pemasukan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Sumber Dana *</label>
                  <select
                    value={sumberDana}
                    onChange={(e) => setSumberDana(e.target.value as BosTransaction['sumberDana'])}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="BOS Reguler">BOS Reguler</option>
                    <option value="BOS Kinerja">BOS Kinerja</option>
                    <option value="BOS Daerah">BOS Daerah</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nominal (Rp) *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={nominal}
                    onChange={(e) => setNominal(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Komponen Penggunaan BOSP *</label>
                  <select
                    value={komponenBosp}
                    onChange={(e) => setKomponenBosp(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {KOMPONEN_BOSP.map((k) => (
                      <option key={k} value={k}>{k}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">8 Standar Nasional Pendidikan *</label>
                  <select
                    value={standarSnp}
                    onChange={(e) => setStandarSnp(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {STANDAR_SNP.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Uraian Transaksi *</label>
                <input
                  type="text"
                  required
                  value={uraian}
                  onChange={(e) => setUraian(e.target.value)}
                  placeholder="Contoh: Pembelian alat tulis kantor dan kertas HVS ujian sumatif"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status Verifikasi SPJ *</label>
                <select
                  value={statusSpj}
                  onChange={(e) => setStatusSpj(e.target.value as BosTransaction['statusSpj'])}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Draft SPJ">Draft SPJ</option>
                  <option value="Terverifikasi">Terverifikasi</option>
                </select>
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
                  {saving ? 'Menyimpan...' : 'Simpan Transaksi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
