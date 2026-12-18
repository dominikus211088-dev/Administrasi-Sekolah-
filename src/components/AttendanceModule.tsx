import { useEffect, useMemo, useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { Check, Save } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { AttendanceRecord, KelasSD, Student } from '../types/school';
import { formatDateId, getTodayIso } from '../utils/format';
import { trimMax } from '../utils/validation';

interface AttendanceModuleProps {
  uid: string;
  students: Student[];
  attendance: AttendanceRecord[];
  onRefresh: () => Promise<void>;
}

type StatusAbsen = AttendanceRecord['status'];

export function AttendanceModule({ uid, students, attendance, onRefresh }: AttendanceModuleProps) {
  const [selectedDate, setSelectedDate] = useState(getTodayIso());
  const [selectedKelas, setSelectedKelas] = useState<'Semua' | KelasSD>('Semua');
  const [drafts, setDrafts] = useState<Record<string, { status: StatusAbsen; keterangan: string }>>({});
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const activeStudents = useMemo(() => {
    return students.filter((s) => {
      if (s.status !== 'Aktif') return false;
      if (selectedKelas !== 'Semua' && s.kelas !== selectedKelas) return false;
      return true;
    });
  }, [students, selectedKelas]);

  useEffect(() => {
    const map: Record<string, { status: StatusAbsen; keterangan: string }> = {};
    for (const st of activeStudents) {
      const existing = attendance.find(
        (a) => a.studentId === st.id && a.tanggal === selectedDate,
      );
      map[st.id] = {
        status: existing ? existing.status : 'Hadir',
        keterangan: existing?.keterangan || '',
      };
    }
    setDrafts(map);
  }, [activeStudents, attendance, selectedDate]);

  const handleSaveBatch = async () => {
    if (activeStudents.length === 0) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      const batch = writeBatch(db);
      const now = serverTimestamp();

      for (const st of activeStudents) {
        const entry = drafts[st.id] || { status: 'Hadir', keterangan: '' };
        const docId = `${uid}_${selectedDate}_${st.id}`;
        const existing = attendance.find((a) => a.id === docId);

        const basePayload: Record<string, unknown> = {
          ownerId: uid,
          studentId: st.id,
          namaSiswa: trimMax(st.namaLengkap, 120),
          kelas: st.kelas,
          rombel: trimMax(st.rombel, 10),
          tanggal: selectedDate,
          status: entry.status,
          updatedAt: now,
        };
        if (entry.keterangan.trim()) {
          basePayload.keterangan = trimMax(entry.keterangan, 200);
        }

        if (existing) {
          batch.update(doc(db, 'attendanceRecords', docId), basePayload);
        } else {
          batch.set(doc(db, 'attendanceRecords', docId), {
            ...basePayload,
            createdAt: now,
          });
        }
      }

      await batch.commit();
      setSavedNotice(true);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'attendanceRecords');
    } finally {
      setSaving(false);
    }
  };

  const summaryToday = useMemo(() => {
    const counts = { Hadir: 0, Sakit: 0, Izin: 0, Alpa: 0 };
    for (const st of activeStudents) {
      const stVal = drafts[st.id]?.status || 'Hadir';
      counts[stVal] += 1;
    }
    return counts;
  }, [activeStudents, drafts]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Presensi Harian Peserta Didik</h2>
          <p className="text-sm text-slate-600">
            Catat kehadiran harian siswa per kelas dan tanggal dalam satu penyimpanan serentak.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveBatch}
          disabled={saving || activeStudents.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {savedNotice ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          <span>{saving ? 'Menyimpan...' : savedNotice ? 'Presensi Tersimpan' : 'Simpan Presensi'}</span>
        </button>
      </div>

      {/* Date & Class Selector + Quick Counts */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tanggal</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value);
                setSavedNotice(false);
              }}
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Filter Kelas</label>
            <select
              value={selectedKelas}
              onChange={(e) => setSelectedKelas(e.target.value as 'Semua' | KelasSD)}
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Semua">Semua Kelas (1–6)</option>
              {(['1', '2', '3', '4', '5', '6'] as const).map((k) => (
                <option key={k} value={k}>Kelas {k}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs font-medium tabular-nums">
          <span className="text-green-700">Hadir: {summaryToday.Hadir}</span>
          <span className="text-amber-700">Sakit: {summaryToday.Sakit}</span>
          <span className="text-blue-800">Izin: {summaryToday.Izin}</span>
          <span className="text-red-700">Alpa: {summaryToday.Alpa}</span>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {activeStudents.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada siswa aktif pada pilihan kelas ini. Silakan tambahkan siswa pada menu Peserta Didik terlebih dahulu.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4">NISN</th>
                  <th className="py-3 px-4">Nama Peserta Didik</th>
                  <th className="py-3 px-4">Rombel</th>
                  <th className="py-3 px-4">Status Kehadiran ({formatDateId(selectedDate)})</th>
                  <th className="py-3 px-4">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {activeStudents.map((st) => {
                  const current = drafts[st.id] || { status: 'Hadir', keterangan: '' };
                  return (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600">{st.nisn}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{st.namaLengkap}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{st.rombel}</td>
                      <td className="py-3 px-4">
                        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                          {(['Hadir', 'Sakit', 'Izin', 'Alpa'] as const).map((statusOption) => (
                            <button
                              key={statusOption}
                              type="button"
                              onClick={() => {
                                setSavedNotice(false);
                                setDrafts((prev) => ({
                                  ...prev,
                                  [st.id]: { ...current, status: statusOption },
                                }));
                              }}
                              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                                current.status === statusOption
                                  ? statusOption === 'Hadir'
                                    ? 'bg-green-700 text-white'
                                    : statusOption === 'Alpa'
                                      ? 'bg-red-700 text-white'
                                      : 'bg-amber-600 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {statusOption}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={current.keterangan}
                          onChange={(e) => {
                            setSavedNotice(false);
                            setDrafts((prev) => ({
                              ...prev,
                              [st.id]: { ...current, keterangan: e.target.value },
                            }));
                          }}
                          placeholder="Opsional (surat dokter, izin ortu)..."
                          className="w-full min-w-[200px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
