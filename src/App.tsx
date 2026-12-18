import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import {
  Award,
  BookOpen,
  Building2,
  CalendarCheck,
  GraduationCap,
  Landmark,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Package,
  Users,
  X,
} from 'lucide-react';
import { AttendanceModule } from './components/AttendanceModule';
import { BosModule } from './components/BosModule';
import { CurriculumModule } from './components/CurriculumModule';
import { DashboardOverview } from './components/DashboardOverview';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InventoryModule } from './components/InventoryModule';
import { LettersModule } from './components/LettersModule';
import { LoginScreen } from './components/LoginScreen';
import { P5Module } from './components/P5Module';
import { SchoolProfileModule } from './components/SchoolProfileModule';
import { StaffModule } from './components/StaffModule';
import { StudentsModule } from './components/StudentsModule';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  Assessment,
  AttendanceRecord,
  BosTransaction,
  InventoryItem,
  Letter,
  ModuleKey,
  P5Project,
  SchoolProfile,
  StaffMember,
  Student,
} from './types/school';
import { seedDemoSchoolData } from './utils/seedData';

interface NavItem {
  key: ModuleKey;
  label: string;
  group: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'overview', label: 'Beranda', group: 'Utama', icon: LayoutDashboard },
  { key: 'students', label: 'Peserta Didik', group: 'Kesiswaan & GTK', icon: GraduationCap },
  { key: 'staff', label: 'GTK & Kepegawaian', group: 'Kesiswaan & GTK', icon: Users },
  { key: 'attendance', label: 'Presensi Harian', group: 'Kesiswaan & GTK', icon: CalendarCheck },
  { key: 'curriculum', label: 'Kurikulum & Rapor', group: 'Kurikulum Merdeka', icon: BookOpen },
  { key: 'p5', label: 'Projek P5', group: 'Kurikulum Merdeka', icon: Award },
  { key: 'bos', label: 'Keuangan BOSP', group: 'Tata Usaha & Sarpras', icon: Landmark },
  { key: 'letters', label: 'Persuratan Dinas', group: 'Tata Usaha & Sarpras', icon: Mail },
  { key: 'inventory', label: 'Inventaris Sarpras', group: 'Tata Usaha & Sarpras', icon: Package },
  { key: 'profile', label: 'Profil Sekolah', group: 'Tata Usaha & Sarpras', icon: Building2 },
];

const NAV_GROUPS = ['Utama', 'Kesiswaan & GTK', 'Kurikulum Merdeka', 'Tata Usaha & Sarpras'];

function MainWorkspace({ user }: { user: User }) {
  const [activeModule, setActiveModule] = useState<ModuleKey>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [profile, setProfile] = useState<SchoolProfile | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [p5Projects, setP5Projects] = useState<P5Project[]>([]);
  const [bosTransactions, setBosTransactions] = useState<BosTransaction[]>([]);
  const [letters, setLetters] = useState<Letter[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);

  const uid = user.uid;
  const isAdminUser = user.email === 'venybedi112@gmail.com' && user.emailVerified;

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      const profileSnap = await getDoc(doc(db, 'schoolProfiles', uid));
      setProfile(
        profileSnap.exists()
          ? ({ id: profileSnap.id, ...profileSnap.data() } as SchoolProfile)
          : null,
      );

      const loadCollection = async <T,>(colName: string): Promise<T[]> => {
        try {
          const q = query(collection(db, colName), where('ownerId', '==', uid), limit(100));
          const snap = await getDocs(q);
          return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, colName);
        }
      };

      const [stList, gtkList, attList, asList, p5List, bosList, letList, invList] =
        await Promise.all([
          loadCollection<Student>('students'),
          loadCollection<StaffMember>('staff'),
          loadCollection<AttendanceRecord>('attendanceRecords'),
          loadCollection<Assessment>('assessments'),
          loadCollection<P5Project>('p5Projects'),
          loadCollection<BosTransaction>('bosTransactions'),
          loadCollection<Letter>('letters'),
          loadCollection<InventoryItem>('inventory'),
        ]);

      setStudents(stList.sort((a, b) => a.kelas.localeCompare(b.kelas) || a.namaLengkap.localeCompare(b.namaLengkap)));
      setStaff(gtkList.sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap)));
      setAttendance(attList);
      setAssessments(asList);
      setP5Projects(p5List);
      setBosTransactions(bosList.sort((a, b) => b.tanggal.localeCompare(a.tanggal)));
      setLetters(letList.sort((a, b) => b.tanggalSurat.localeCompare(a.tanggalSurat)));
      setInventory(invList.sort((a, b) => a.kodeBarang.localeCompare(b.kodeBarang)));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `schoolProfiles/${uid}`);
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleSeedDemo = async () => {
    if (profile?.seededDemo) return;
    setSeeding(true);
    try {
      await seedDemoSchoolData(uid);
      await fetchAllData();
    } finally {
      setSeeding(false);
    }
  };

  const activeNav = NAV_ITEMS.find((n) => n.key === activeModule) || NAV_ITEMS[0];

  const handleSelectNav = (key: ModuleKey) => {
    setActiveModule(key);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 bg-white border-r border-slate-200 shrink-0 no-print">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-3">
          <svg
            className="w-7 h-7 text-blue-900 shrink-0"
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
          >
            <rect x="2" y="2" width="28" height="28" rx="6" fill="currentColor" />
            <path d="M9 10.5C9 9.67 9.67 9 10.5 9H15.5V23H10.5C9.67 23 9 22.33 9 21.5V10.5Z" fill="#FFFFFF" />
            <path d="M16.5 9H21.5C22.33 9 23 9.67 23 10.5V21.5C23 22.33 22.33 23 21.5 23H16.5V9Z" fill="#F59E0B" />
          </svg>
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            SIAS-SD
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group} className="space-y-1">
              <p className="px-3 text-[11px] font-semibold text-slate-400 tracking-wide">
                {group}
              </p>
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                const isActive = item.key === activeModule;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleSelectNav(item.key)}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-blue-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
          <p className="font-medium text-slate-800 truncate">{user.displayName || user.email}</p>
          <p className="truncate">{profile?.namaSekolah || 'Sekolah Belum Diatur'}</p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-white border-r border-slate-200 flex flex-col h-full z-10">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <span className="text-base font-bold text-slate-900">SIAS-SD</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-800 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto">
              {NAV_GROUPS.map((group) => (
                <div key={group} className="space-y-1">
                  <p className="px-3 text-[11px] font-semibold text-slate-400">{group}</p>
                  {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                    const Icon = item.icon;
                    const isActive = item.key === activeModule;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => handleSelectNav(item.key)}
                        className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg ${
                          isActive ? 'bg-blue-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              aria-label="Buka Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 truncate whitespace-nowrap">
              <span className="hidden sm:inline">{profile?.namaSekolah || 'SIAS-SD'}</span>
              <span className="hidden sm:inline mx-2 text-slate-300">/</span>
              <span className="font-semibold text-slate-900">{activeNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {profile && (
              <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap tabular-nums">
                TA {profile.tahunAjaran} · Semester {profile.semester}
              </span>
            )}
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">
          {loading ? (
            <div className="space-y-4">
              <div className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
                ))}
              </div>
              <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {activeModule === 'overview' && (
                <DashboardOverview
                  profile={profile}
                  students={students}
                  staff={staff}
                  attendance={attendance}
                  assessments={assessments}
                  p5Projects={p5Projects}
                  bosTransactions={bosTransactions}
                  letters={letters}
                  inventory={inventory}
                  seeding={seeding}
                  onSeedDemo={handleSeedDemo}
                  onNavigate={setActiveModule}
                />
              )}
              {activeModule === 'students' && (
                <StudentsModule
                  uid={uid}
                  students={students}
                  profile={profile}
                  onRefresh={fetchAllData}
                />
              )}
              {activeModule === 'staff' && (
                <StaffModule uid={uid} staff={staff} onRefresh={fetchAllData} />
              )}
              {activeModule === 'attendance' && (
                <AttendanceModule
                  uid={uid}
                  students={students}
                  attendance={attendance}
                  onRefresh={fetchAllData}
                />
              )}
              {activeModule === 'curriculum' && (
                <CurriculumModule
                  uid={uid}
                  students={students}
                  assessments={assessments}
                  attendance={attendance}
                  profile={profile}
                  onRefresh={fetchAllData}
                />
              )}
              {activeModule === 'p5' && (
                <P5Module
                  uid={uid}
                  isAdminUser={isAdminUser}
                  projects={p5Projects}
                  profile={profile}
                  onRefresh={fetchAllData}
                />
              )}
              {activeModule === 'bos' && (
                <BosModule
                  uid={uid}
                  isAdminUser={isAdminUser}
                  transactions={bosTransactions}
                  onRefresh={fetchAllData}
                />
              )}
              {activeModule === 'letters' && (
                <LettersModule
                  uid={uid}
                  isAdminUser={isAdminUser}
                  letters={letters}
                  onRefresh={fetchAllData}
                />
              )}
              {activeModule === 'inventory' && (
                <InventoryModule uid={uid} items={inventory} onRefresh={fetchAllData} />
              )}
              {activeModule === 'profile' && (
                <SchoolProfileModule uid={uid} profile={profile} onRefresh={fetchAllData} />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm text-slate-600">Memuat Sistem Administrasi Sekolah Dasar...</p>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      {user ? <MainWorkspace user={user} /> : <LoginScreen />}
    </ErrorBoundary>
  );
}
