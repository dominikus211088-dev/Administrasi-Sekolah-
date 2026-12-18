import { useEffect, useState, type FormEvent } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Check, Save } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { SchoolProfile } from '../types/school';
import { stripEmptyOptional, trimMax, validateNpsn, validateSchoolYear } from '../utils/validation';

interface SchoolProfileModuleProps {
  uid: string;
  profile: SchoolProfile | null;
  onRefresh: () => Promise<void>;
}

export function SchoolProfileModule({ uid, profile, onRefresh }: SchoolProfileModuleProps) {
  const [npsn, setNpsn] = useState('20104588');
  const [nss, setNss] = useState('');
  const [namaSekolah, setNamaSekolah] = useState('');
  const [statusSekolah, setStatusSekolah] = useState<'Negeri' | 'Swasta'>('Negeri');
  const [akreditasi, setAkreditasi] = useState<SchoolProfile['akreditasi']>('A');
  const [alamat, setAlamat] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [kabupatenKota, setKabupatenKota] = useState('');
  const [provinsi, setProvinsi] = useState('');
  const [kepalaSekolah, setKepalaSekolah] = useState('');
  const [nipKepalaSekolah, setNipKepalaSekolah] = useState('');
  const [bendaharaBos, setBendaharaBos] = useState('');
  const [operatorSekolah, setOperatorSekolah] = useState('');
  const [tahunAjaran, setTahunAjaran] = useState('2026/2027');
  const [semester, setSemester] = useState<'Ganjil' | 'Genap'>('Ganjil');
  const [kurikulum, setKurikulum] = useState<SchoolProfile['kurikulum']>('Kurikulum Merdeka');

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setNpsn(profile.npsn);
      setNss(profile.nss || '');
      setNamaSekolah(profile.namaSekolah);
      setStatusSekolah(profile.statusSekolah);
      setAkreditasi(profile.akreditasi);
      setAlamat(profile.alamat || '');
      setKecamatan(profile.kecamatan || '');
      setKabupatenKota(profile.kabupatenKota || '');
      setProvinsi(profile.provinsi || '');
      setKepalaSekolah(profile.kepalaSekolah);
      setNipKepalaSekolah(profile.nipKepalaSekolah || '');
      setBendaharaBos(profile.bendaharaBos || '');
      setOperatorSekolah(profile.operatorSekolah || '');
      setTahunAjaran(profile.tahunAjaran);
      setSemester(profile.semester);
      setKurikulum(profile.kurikulum);
    }
  }, [profile]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedNotice(false);

    const npsnErr = validateNpsn(npsn);
    if (npsnErr) {
      setErrorMsg(npsnErr);
      return;
    }
    const taErr = validateSchoolYear(tahunAjaran);
    if (taErr) {
      setErrorMsg(taErr);
      return;
    }
    if (namaSekolah.trim().length < 3 || kepalaSekolah.trim().length < 2) {
      setErrorMsg('Nama sekolah dan Kepala Sekolah wajib diisi lengkap.');
      return;
    }

    setSaving(true);
    const payload = stripEmptyOptional({
      ownerId: uid,
      npsn: trimMax(npsn, 12),
      nss: trimMax(nss, 30) || undefined,
      namaSekolah: trimMax(namaSekolah, 120),
      statusSekolah,
      akreditasi,
      alamat: trimMax(alamat, 250) || undefined,
      kecamatan: trimMax(kecamatan, 80) || undefined,
      kabupatenKota: trimMax(kabupatenKota, 80) || undefined,
      provinsi: trimMax(provinsi, 80) || undefined,
      kepalaSekolah: trimMax(kepalaSekolah, 100),
      nipKepalaSekolah: trimMax(nipKepalaSekolah, 30) || undefined,
      bendaharaBos: trimMax(bendaharaBos, 100) || undefined,
      operatorSekolah: trimMax(operatorSekolah, 100) || undefined,
      tahunAjaran: trimMax(tahunAjaran, 20),
      semester,
      kurikulum,
      seededDemo: profile?.seededDemo ?? false,
      updatedAt: serverTimestamp(),
    });

    try {
      const ref = doc(db, 'schoolProfiles', uid);
      if (profile) {
        const { ownerId: _ignored, ...updateData } = payload;
        await updateDoc(ref, updateData);
      } else {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      setSavedNotice(true);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, profile ? OperationType.UPDATE : OperationType.CREATE, `schoolProfiles/${uid}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Profil & Identitas Satuan Pendidikan</h2>
        <p className="text-sm text-slate-600">
          Identitas ini digunakan otomatis pada kop surat resmi, surat keterangan siswa, dan cetakan Rapor Kurikulum Merdeka.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        {errorMsg && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">NPSN (8–12 Digit) *</label>
            <input
              type="text"
              required
              value={npsn}
              onChange={(e) => setNpsn(e.target.value.replace(/\D/g, ''))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">NSS</label>
            <input
              type="text"
              value={nss}
              onChange={(e) => setNss(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Akreditasi *</label>
            <select
              value={akreditasi}
              onChange={(e) => setAkreditasi(e.target.value as SchoolProfile['akreditasi'])}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="A">A (Unggul)</option>
              <option value="B">B (Baik)</option>
              <option value="C">C (Cukup)</option>
              <option value="Belum Terakreditasi">Belum Terakreditasi</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Sekolah *</label>
            <input
              type="text"
              required
              value={namaSekolah}
              onChange={(e) => setNamaSekolah(e.target.value)}
              placeholder="SD Negeri 01 Harapan Nusantara"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Status Sekolah *</label>
            <select
              value={statusSekolah}
              onChange={(e) => setStatusSekolah(e.target.value as 'Negeri' | 'Swasta')}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Negeri">Negeri</option>
              <option value="Swasta">Swasta</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Alamat Jalan</label>
            <input
              type="text"
              value={alamat}
              onChange={(e) => setAlamat(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Kecamatan</label>
            <input
              type="text"
              value={kecamatan}
              onChange={(e) => setKecamatan(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Kabupaten / Kota</label>
            <input
              type="text"
              value={kabupatenKota}
              onChange={(e) => setKabupatenKota(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Kepala Sekolah *</label>
            <input
              type="text"
              required
              value={kepalaSekolah}
              onChange={(e) => setKepalaSekolah(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">NIP Kepala Sekolah</label>
            <input
              type="text"
              value={nipKepalaSekolah}
              onChange={(e) => setNipKepalaSekolah(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Bendahara BOSP</label>
            <input
              type="text"
              value={bendaharaBos}
              onChange={(e) => setBendaharaBos(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Operator Dapodik</label>
            <input
              type="text"
              value={operatorSekolah}
              onChange={(e) => setOperatorSekolah(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Tahun Ajaran *</label>
            <input
              type="text"
              required
              value={tahunAjaran}
              onChange={(e) => setTahunAjaran(e.target.value)}
              placeholder="2026/2027"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Semester Aktif *</label>
            <select
              value={semester}
              onChange={(e) => setSemester(e.target.value as 'Ganjil' | 'Genap')}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Kurikulum Berlaku *</label>
            <select
              value={kurikulum}
              onChange={(e) => setKurikulum(e.target.value as SchoolProfile['kurikulum'])}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Kurikulum Merdeka">Kurikulum Merdeka</option>
              <option value="Kurikulum 2013 (Transisi)">Kurikulum 2013 (Transisi)</option>
            </select>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
          <span className="text-xs text-green-700 font-medium">
            {savedNotice ? 'Profil satuan pendidikan berhasil diperbarui.' : ''}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg cursor-pointer"
          >
            {savedNotice ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Menyimpan...' : 'Simpan Profil Sekolah'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
