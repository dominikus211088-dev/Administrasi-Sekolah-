import { useState, type FormEvent } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  DIMENSI_P5,
  TEMA_P5_SD,
  type FaseKurikulum,
  type P5Project,
  type SchoolProfile,
} from '../types/school';
import { stripEmptyOptional, trimMax } from '../utils/validation';

interface P5ModuleProps {
  uid: string;
  isAdminUser: boolean;
  projects: P5Project[];
  profile: SchoolProfile | null;
  onRefresh: () => Promise<void>;
}

const CAPAIAN_LABELS: Record<P5Project['capaianUmum'], string> = {
  BB: 'BB (Belum Berkembang)',
  MB: 'MB (Mulai Berkembang)',
  BSH: 'BSH (Berkembang Sesuai Harapan)',
  SB: 'SB (Sangat Berkembang)',
};

export function P5Module({ uid, isAdminUser, projects, profile, onRefresh }: P5ModuleProps) {
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [judulProjek, setJudulProjek] = useState('');
  const [tema, setTema] = useState<P5Project['tema']>(TEMA_P5_SD[0]);
  const [fase, setFase] = useState<FaseKurikulum>('B');
  const [kelasTarget, setKelasTarget] = useState('Kelas 3 & 4');
  const [dimensiUtama, setDimensiUtama] = useState(DIMENSI_P5[2]);
  const [koordinator, setKoordinator] = useState('');
  const [status, setStatus] = useState<P5Project['status']>('Pelaksanaan');
  const [capaianUmum, setCapaianUmum] = useState<P5Project['capaianUmum']>('BSH');
  const [deskripsiProjek, setDeskripsiProjek] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const openCreate = () => {
    setEditingId(null);
    setJudulProjek('');
    setTema(TEMA_P5_SD[0]);
    setFase('B');
    setKelasTarget('Kelas 3 & 4');
    setDimensiUtama(DIMENSI_P5[2]);
    setKoordinator(profile?.kepalaSekolah || '');
    setStatus('Perencanaan');
    setCapaianUmum('MB');
    setDeskripsiProjek('');
    setFormError(null);
    setShowModal(true);
  };

  const openEdit = (p: P5Project) => {
    setEditingId(p.id);
    setJudulProjek(p.judulProjek);
    setTema(p.tema);
    setFase(p.fase);
    setKelasTarget(p.kelasTarget);
    setDimensiUtama(p.dimensiUtama);
    setKoordinator(p.koordinator);
    setStatus(p.status);
    setCapaianUmum(p.capaianUmum);
    setDeskripsiProjek(p.deskripsiProjek || '');
    setFormError(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (judulProjek.trim().length < 3) {
      setFormError('Judul projek P5 minimal 3 karakter.');
      return;
    }
    if (koordinator.trim().length < 2) {
      setFormError('Nama koordinator projek wajib diisi.');
      return;
    }

    setSaving(true);
    const payload = stripEmptyOptional({
      ownerId: uid,
      judulProjek: trimMax(judulProjek, 150),
      tema,
      fase,
      kelasTarget: trimMax(kelasTarget, 30),
      dimensiUtama: trimMax(dimensiUtama, 120),
      tahunAjaran: profile?.tahunAjaran || '2026/2027',
      semester: profile?.semester || 'Ganjil',
      koordinator: trimMax(koordinator, 100),
      status,
      capaianUmum,
      deskripsiProjek: trimMax(deskripsiProjek, 600) || undefined,
      updatedAt: serverTimestamp(),
    });

    try {
      if (editingId) {
        const { ownerId: _ignored, ...updateData } = payload;
        await updateDoc(doc(db, 'p5Projects', editingId), updateData);
      } else {
        await addDoc(collection(db, 'p5Projects'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      setShowModal(false);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, editingId ? OperationType.UPDATE : OperationType.CREATE, 'p5Projects');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: P5Project) => {
    if (!window.confirm(`Hapus projek P5 "${p.judulProjek}"?`)) return;
    try {
      await deleteDoc(doc(db, 'p5Projects', p.id));
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `p5Projects/${p.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Projek Penguatan Profil Pelajar Pancasila (P5)
          </h2>
          <p className="text-sm text-slate-600">
            Perencanaan tema kokurikuler SD, pemetaan dimensi Profil Pelajar Pancasila, dan capaian BB/MB/BSH/SB.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Tambah Projek P5</span>
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-800">Belum ada program P5 yang terdaftar.</p>
          <p className="text-xs text-slate-500">
            Sekolah Dasar wajib melaksanakan minimal 2 projek P5 dengan tema berbeda dalam 1 tahun ajaran.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-900 text-white text-xs font-medium rounded-lg hover:bg-blue-800 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Buat Projek P5</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {projects.map((p) => {
            const locked = p.status === 'Selesai' && !isAdminUser;
            return (
              <div
                key={p.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                    <span>
                      Fase {p.fase} ({p.kelasTarget}) · {p.tema}
                    </span>
                    <span
                      className={`font-semibold ${
                        p.status === 'Selesai' || p.status === 'Panen Karya'
                          ? 'text-green-700'
                          : 'text-blue-800'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{p.judulProjek}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {p.deskripsiProjek || 'Program kokurikuler penguatan karakter Profil Pelajar Pancasila.'}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Dimensi: <strong className="text-slate-800">{p.dimensiUtama}</strong></span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Koordinator: {p.koordinator}</span>
                    <span className="font-mono font-medium text-slate-900">
                      {CAPAIAN_LABELS[p.capaianUmum]}
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => openEdit(p)}
                      title={locked ? 'Projek selesai terkunci' : 'Ubah Projek P5'}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 rounded-md cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>{locked ? 'Terkunci' : 'Edit'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="text-base font-semibold text-slate-900">
                {editingId ? 'Ubah Projek P5' : 'Tambah Projek P5 Baru'}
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

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Judul Projek *</label>
                <input
                  type="text"
                  required
                  value={judulProjek}
                  onChange={(e) => setJudulProjek(e.target.value)}
                  placeholder="Contoh: Bank Sampah Cilik & Kompos Sekolah"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tema P5 SD *</label>
                  <select
                    value={tema}
                    onChange={(e) => setTema(e.target.value as P5Project['tema'])}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {TEMA_P5_SD.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Dimensi Utama *</label>
                  <select
                    value={dimensiUtama}
                    onChange={(e) => setDimensiUtama(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {DIMENSI_P5.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Fase *</label>
                  <select
                    value={fase}
                    onChange={(e) => {
                      const f = e.target.value as FaseKurikulum;
                      setFase(f);
                      setKelasTarget(f === 'A' ? 'Kelas 1 & 2' : f === 'B' ? 'Kelas 3 & 4' : 'Kelas 5 & 6');
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="A">Fase A (Kelas 1–2)</option>
                    <option value="B">Fase B (Kelas 3–4)</option>
                    <option value="C">Fase C (Kelas 5–6)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Target Kelas *</label>
                  <input
                    type="text"
                    required
                    value={kelasTarget}
                    onChange={(e) => setKelasTarget(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Koordinator *</label>
                  <input
                    type="text"
                    required
                    value={koordinator}
                    onChange={(e) => setKoordinator(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status *</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as P5Project['status'])}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Perencanaan">Perencanaan</option>
                    <option value="Pelaksanaan">Pelaksanaan</option>
                    <option value="Panen Karya">Panen Karya</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Capaian Umum *</label>
                  <select
                    value={capaianUmum}
                    onChange={(e) => setCapaianUmum(e.target.value as P5Project['capaianUmum'])}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="BB">BB - Belum Berkembang</option>
                    <option value="MB">MB - Mulai Berkembang</option>
                    <option value="BSH">BSH - Berkembang Sesuai Harapan</option>
                    <option value="SB">SB - Sangat Berkembang</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Deskripsi Kegiatan</label>
                <textarea
                  rows={3}
                  value={deskripsiProjek}
                  onChange={(e) => setDeskripsiProjek(e.target.value)}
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
                  {saving ? 'Menyimpan...' : 'Simpan Projek P5'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
