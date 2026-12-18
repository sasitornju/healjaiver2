import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Building2,
  CalendarCog,
  CheckCircle2,
  Database,
  Download,
  ImagePlus,
  Lightbulb,
  Lock,
  LogOut,
  MessageSquareHeart,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  INITIAL_JAR_MESSAGES,
  PROJECT_GRADIENT_PRESETS,
  PROJECT_ICON_OPTIONS,
  SEAMSI_SLIPS,
  type GiveGrowProject,
  type GiveGrowRegistration,
  type JarMessage,
  type MonthIconType,
} from '../data/kindnessData';
import { MonthIconSvg } from './Illustrations';
import {
  uploadImageToDrive,
  createGiveGrowSpreadsheet,
  fetchSpreadsheetMetadata,
  syncValuesToSheet,
} from '../services/googleWorkspace';
import type {
  SharedCategory,
  SharedItem,
  UserWorkspaceConfig,
  WellnessActivityLog,
  WellnessDailyStat,
  WellnessFeatureType,
} from '../services/firestoreDb';
import { SharedWorkspaceHub } from './SharedWorkspaceHub';

export interface SubmittedIdeaRecord {
  id: string;
  projectId: string;
  monthName: string;
  idea: string;
  submittedAt: string;
}

interface AdminModalProps {
  isOpen: boolean;
  projects: GiveGrowProject[];
  registrations: GiveGrowRegistration[];
  ideas: SubmittedIdeaRecord[];
  userJarNotes: JarMessage[];
  isCheckingAuth: boolean;
  needsAuth: boolean;
  authUser: User | null;
  accessToken: string | null;
  isLoggingIn: boolean;
  authNotice: string | null;
  isCloudAdmin: boolean;
  sharedItems: SharedItem[];
  isLoadingItems: boolean;
  workspaceConfig: UserWorkspaceConfig | null;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onAuthExpired: (notice: string) => void;
  onCreateSharedItem: (input: {
    title: string;
    description: string;
    category: SharedCategory;
    imageUrl?: string;
    driveFileId?: string;
    driveWebViewLink?: string;
    department?: string;
    extraNote?: string;
    source?: 'app' | 'google_sheet';
  }) => Promise<SharedItem>;
  onDeleteSharedItem: (itemId: string) => Promise<void>;
  onSaveWorkspaceConfig: (config: Omit<UserWorkspaceConfig, 'ownerUid'>) => Promise<void>;
  onRefreshSharedItems: () => Promise<void>;
  onClose: () => void;
  onDeleteRegistration: (id: string) => void;
  onUpdateProject: (updated: GiveGrowProject) => void;
  onDeleteIdea: (id: string) => void;
  onDeleteJarNote: (id: string) => void;
  onAddAdminJarNote: (note: Omit<JarMessage, 'id'>) => void;
  wellnessCounts: { jar: number; color: number; seamsi: number; horoscope: number };
  wellnessDailyStats: WellnessDailyStat[];
  wellnessActivityLogs: WellnessActivityLog[];
  pendingWellnessSyncCount: number;
  isLoadingWellnessStats: boolean;
  onRefreshWellnessStats: () => Promise<void>;
  onSyncPendingWellnessStats: () => Promise<void>;
  onDeleteWellnessStatDate: (dateKey: string) => void;
  onDeleteWellnessLog: (logId: string) => void;
}

type AdminTab = 'registrations' | 'projects' | 'community' | 'wellness' | 'database';

const DEMO_ADMIN_PIN = '2026';

const WELLNESS_FEATURE_META: Record<WellnessFeatureType, { label: string; color: string; bg: string }> = {
  jar: { label: 'โหลสุ่มข้อความ', color: '#9E340E', bg: '#FFF6EC' },
  seamsi: { label: 'เซียมซีใจฟู', color: '#0B5D42', bg: '#EFFCF5' },
  color: { label: 'เช็คสีมงคล 2569', color: '#54229E', bg: '#F7F3FF' },
  horoscope: { label: 'เช็คดวงในแต่ละวัน', color: '#C94A38', bg: '#FFF4F2' },
};

function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ'));
      img.onload = () => {
        const maxDim = 640;
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('ไม่สามารถประมวลผลรูปภาพได้'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  projects,
  registrations,
  ideas,
  userJarNotes,
  isCheckingAuth,
  needsAuth,
  authUser,
  accessToken,
  isLoggingIn,
  authNotice,
  isCloudAdmin,
  sharedItems,
  isLoadingItems,
  workspaceConfig,
  onGoogleSignIn,
  onGoogleSignOut,
  onAuthExpired,
  onCreateSharedItem,
  onDeleteSharedItem,
  onSaveWorkspaceConfig,
  onRefreshSharedItems,
  onClose,
  onDeleteRegistration,
  onUpdateProject,
  onDeleteIdea,
  onDeleteJarNote,
  onAddAdminJarNote,
  wellnessCounts,
  wellnessDailyStats,
  wellnessActivityLogs,
  pendingWellnessSyncCount,
  isLoadingWellnessStats,
  onRefreshWellnessStats,
  onSyncPendingWellnessStats,
  onDeleteWellnessStatDate,
  onDeleteWellnessLog,
}) => {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isUploadingProjectImage, setIsUploadingProjectImage] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTab>('registrations');

  // Registrations filter
  const [filterProject, setFilterProject] = useState<string>('all');
  const [deptSearch, setDeptSearch] = useState('');

  // Project editor state
  const [editingProjectId, setEditingProjectId] = useState<string>(projects[0]?.id ?? 'month-01');
  const [editTitle, setEditTitle] = useState('');
  const [editShortDesc, setEditShortDesc] = useState('');
  const [editFullDesc, setEditFullDesc] = useState('');
  const [editGoal, setEditGoal] = useState('');
  const [editStatus, setEditStatus] = useState<'active' | 'upcoming'>('active');
  const [editIcon, setEditIcon] = useState<MonthIconType>('calendar');
  const [editGradient, setEditGradient] = useState<string>(PROJECT_GRADIENT_PRESETS[0].gradientClass);
  const [editCustomImage, setEditCustomImage] = useState<string>('');
  const [editSubmissionsClosed, setEditSubmissionsClosed] = useState(false);
  const [imageUploadError, setImageUploadError] = useState('');
  const [projectSavedToast, setProjectSavedToast] = useState(false);

  // Admin Jar Note state
  const [adminNoteMsg, setAdminNoteMsg] = useState('');
  const [adminNoteCat, setAdminNoteCat] = useState<'ให้กำลังใจ' | 'คำชื่นชม' | 'คำขอบคุณ'>('ให้กำลังใจ');
  const [jarSearch, setJarSearch] = useState('');
  const [seamsiSearch, setSeamsiSearch] = useState('');

  // Wellness Google Sheet export state
  const [isExportingWellnessSheet, setIsExportingWellnessSheet] = useState(false);
  const [wellnessSheetMsg, setWellnessSheetMsg] = useState<string | null>(null);
  const [wellnessSheetError, setWellnessSheetError] = useState<string | null>(null);

  const handleExportWellnessToSheet = async () => {
    if (!accessToken) {
      onGoogleSignIn();
      return;
    }
    setIsExportingWellnessSheet(true);
    setWellnessSheetError(null);
    setWellnessSheetMsg(null);
    try {
      let sheetId = workspaceConfig?.spreadsheetId;
      let sheetTitle = workspaceConfig?.spreadsheetTitle || 'ส่งใจ Give & Grow — คลังข้อมูล';
      let sheetUrl = workspaceConfig?.spreadsheetUrl;

      if (!sheetId) {
        const created = await createGiveGrowSpreadsheet(accessToken);
        sheetId = created.spreadsheetId;
        sheetTitle = created.spreadsheetTitle;
        sheetUrl = created.spreadsheetUrl;
        await onSaveWorkspaceConfig({
          spreadsheetId: sheetId,
          spreadsheetTitle: sheetTitle,
          spreadsheetUrl: sheetUrl,
          selectedTab: 'WellnessStats',
        });
      }

      const meta = await fetchSpreadsheetMetadata(accessToken, sheetId);
      const targetTab = meta.sheetNames.includes('WellnessStats') ? 'WellnessStats' : meta.sheetNames[0];

      const wellnessRows: Array<Array<string | number | boolean>> = [
        ['วันที่ (Date)', 'โหลกำลังใจ', 'เซียมซีใจฟู', 'เช็คสีมงคล 2569', 'เช็คดวงในแต่ละวัน', 'รวมทั้งหมด'],
        ...wellnessDailyStats.map((w) => [
          w.dateKey,
          w.jarCount,
          w.seamsiCount,
          w.colorCount,
          w.horoscopeCount,
          w.totalCount,
        ]),
      ];

      await syncValuesToSheet(accessToken, sheetId, targetTab, wellnessRows);
      setWellnessSheetMsg(`ส่งออกข้อมูลสถิติเติมพลังใจ ${wellnessDailyStats.length} วัน ไปยัง Google Sheet สำเร็จแล้ว!`);
    } catch (err) {
      setWellnessSheetError(err instanceof Error ? err.message : 'ไม่สามารถส่งออกไปยัง Google Sheet ได้');
    } finally {
      setIsExportingWellnessSheet(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setPinError('');
    setProjectSavedToast(false);
    setImageUploadError('');
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    const target = projects.find((p) => p.id === editingProjectId);
    if (target) {
      setEditTitle(target.title);
      setEditShortDesc(target.shortDesc);
      setEditFullDesc(target.fullDesc ?? '');
      setEditGoal(target.impactGoal ?? '');
      setEditStatus(target.status);
      setEditIcon(target.icon);
      setEditGradient(target.headerGradient);
      setEditCustomImage(target.customImageUrl ?? '');
      setEditSubmissionsClosed(Boolean(target.submissionsClosed));
      setImageUploadError('');
      setProjectSavedToast(false);
    }
  }, [editingProjectId, projects]);

  if (!isOpen) return null;

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === DEMO_ADMIN_PIN) {
      setIsUnlocked(true);
      setPinInput('');
      setPinError('');
    } else {
      setPinError('รหัสผ่านไม่ถูกต้อง (รหัสสำหรับทดสอบคือ 2026)');
    }
  };

  const activeProjects = projects.filter((p) => p.status === 'active');

  const filteredRegistrations = registrations.filter((r) => {
    const matchesProject = filterProject === 'all' || r.projectId === filterProject;
    const matchesDept =
      !deptSearch.trim() ||
      r.department.toLowerCase().includes(deptSearch.trim().toLowerCase());
    return matchesProject && matchesDept;
  });

  const departmentSummary = registrations.reduce<Record<string, number>>((acc, item) => {
    const key = item.department.trim();
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});
  const sortedDepartments = Object.entries(departmentSummary).sort((a, b) => b[1] - a[1]);

  const handleExportCsv = () => {
    const header = ['รหัส', 'เดือน', 'โครงการ', 'สำนัก', 'สนใจเข้าร่วม', 'เวลาที่ส่งข้อมูล'];
    const rows = filteredRegistrations.map((r) => [
      r.id,
      r.monthName,
      r.projectTitle,
      r.department,
      r.interested ? 'สนใจเข้าร่วม' : '-',
      new Date(r.submittedAt).toLocaleString('th-TH'),
    ]);

    const csvContent =
      '\uFEFF' +
      [header, ...rows]
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `give-and-grow-departments-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageUploadError('');
    setIsUploadingProjectImage(true);
    try {
      if (accessToken) {
        const uploaded = await uploadImageToDrive(accessToken, file, `ภาพหน้าปกโครงการ Give & Grow`);
        setEditCustomImage(uploaded.imageUrl);
      } else {
        const dataUrl = await compressImageFile(file);
        setEditCustomImage(dataUrl);
      }
    } catch (err) {
      setImageUploadError(err instanceof Error ? err.message : 'อัปโหลดรูปไม่สำเร็จ');
    } finally {
      setIsUploadingProjectImage(false);
    }
    e.target.value = '';
  };

  const handleSaveProjectEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = projects.find((p) => p.id === editingProjectId);
    if (!target) return;

    onUpdateProject({
      ...target,
      status: editStatus,
      title: editTitle.trim() || (editStatus === 'upcoming' ? 'รอประกาศโครงการ' : target.title),
      shortDesc: editShortDesc.trim() || target.shortDesc,
      fullDesc: editFullDesc.trim() || target.fullDesc || editShortDesc.trim(),
      impactGoal: editGoal.trim() || target.impactGoal,
      icon: editIcon,
      headerGradient: editGradient,
      customImageUrl: editCustomImage.trim() ? editCustomImage.trim() : undefined,
      submissionsClosed: editSubmissionsClosed,
    });
    setProjectSavedToast(true);
    setTimeout(() => setProjectSavedToast(false), 2500);
  };

  const handleToggleSubmissionsClosed = () => {
    const target = projects.find((p) => p.id === editingProjectId);
    if (!target) return;
    const nextClosed = !editSubmissionsClosed;
    setEditSubmissionsClosed(nextClosed);
    onUpdateProject({
      ...target,
      status: editStatus,
      title: editTitle.trim() || (editStatus === 'upcoming' ? 'รอประกาศโครงการ' : target.title),
      shortDesc: editShortDesc.trim() || target.shortDesc,
      fullDesc: editFullDesc.trim() || target.fullDesc || editShortDesc.trim(),
      impactGoal: editGoal.trim() || target.impactGoal,
      icon: editIcon,
      headerGradient: editGradient,
      customImageUrl: editCustomImage.trim() ? editCustomImage.trim() : undefined,
      submissionsClosed: nextClosed,
    });
    setProjectSavedToast(true);
    setTimeout(() => setProjectSavedToast(false), 2500);
  };

  const handleAddOfficialJarNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = adminNoteMsg.trim();
    if (trimmed.length < 4) return;
    onAddAdminJarNote({
      category: adminNoteCat,
      message: trimmed,
      subtext: 'ข้อความส่งกำลังใจจากทีมผู้ดูแลโครงการ',
      sender: 'จากทีมงาน Give & Grow',
      isUserCreated: true,
    });
    setAdminNoteMsg('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl rounded-3xl bg-[#FFFDFB] border border-[#E5D8C9] shadow-2xl overflow-hidden animate-card-reveal max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 bg-[#2A231E] text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-amber-300 shrink-0" aria-hidden="true" />
            <div>
              <h3 id="admin-modal-title" className="text-base sm:text-lg font-bold">
                ระบบผู้ดูแลโครงการ Give &amp; Grow (Admin Console)
              </h3>
              <p className="text-xs text-white/75">
                จัดการข้อมูลสำนักที่สนใจเข้าร่วม ปรับปรุงโครงการและรูปภาพ 12 เดือน และตรวจสอบข้อความชุมชน
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isUnlocked && (
              <button
                type="button"
                onClick={() => setIsUnlocked(false)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>ล็อกหน้าจอ</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างแอดมิน"
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Bar when unlocked */}
        {isUnlocked && (
          <div className="px-6 py-3 bg-[#F7F1E9] border-b border-[#EAE0D5] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('registrations')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'registrations'
                    ? 'bg-[#2A231E] text-white'
                    : 'bg-white text-[#57493F] border border-[#E5D8C9] hover:text-[#2A231E]'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>ข้อมูลสำนักที่เข้าร่วม ({registrations.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('projects')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'projects'
                    ? 'bg-[#2A231E] text-white'
                    : 'bg-white text-[#57493F] border border-[#E5D8C9] hover:text-[#2A231E]'
                }`}
              >
                <CalendarCog className="w-3.5 h-3.5" />
                <span>จัดการโครงการ &amp; รูปภาพ 12 เดือน</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('community')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'community'
                    ? 'bg-[#2A231E] text-white'
                    : 'bg-white text-[#57493F] border border-[#E5D8C9] hover:text-[#2A231E]'
                }`}
              >
                <MessageSquareHeart className="w-3.5 h-3.5" />
                <span>ไอเดีย &amp; โหลกำลังใจ ({ideas.length + userJarNotes.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('wellness')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'wellness'
                    ? 'bg-[#9E340E] text-white'
                    : 'bg-white text-[#9E340E] border border-[#FAD6AF] hover:bg-[#FFF6EC]'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>สถิติเติมพลังใจ ({wellnessDailyStats.length} วัน)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('database')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'database'
                    ? 'bg-[#0B5D42] text-white'
                    : 'bg-white text-[#0B5D42] border border-[#BEE2CE] hover:bg-[#F2FBF6]'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                <span>Database &amp; Google Sheets</span>
              </button>
            </div>

            {isCloudAdmin && accessToken ? (
              <span className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                เชื่อมต่อ Google &amp; ฐานข้อมูลแล้ว
              </span>
            ) : (
              <button
                type="button"
                onClick={onGoogleSignIn}
                className="px-3 py-1.5 rounded-xl bg-white border border-[#DFD2C3] hover:bg-[#FAF6F0] text-[11px] font-semibold text-[#9E340E] cursor-pointer whitespace-nowrap"
              >
                เชื่อมต่อ Google เพื่อซิงก์ฐานข้อมูล
              </button>
            )}
          </div>
        )}

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {!isUnlocked ? (
            <form onSubmit={handleUnlock} className="max-w-sm mx-auto py-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#FAF3EB] border border-[#EADBC9] text-[#9E340E] flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h4 className="text-lg font-bold text-[#2A231E]">ยืนยันสิทธิ์ผู้ดูแลระบบ</h4>
                <p className="mt-1 text-xs text-[#6B5E54]">
                  ข้อมูลการลงชื่อจากสำนักต่าง ๆ จะถูกจำกัดการเข้าถึงเฉพาะผู้ดูแลเท่านั้น
                </p>
              </div>
              <div className="space-y-2 text-left">
                <label htmlFor="admin-pin" className="block text-xs font-semibold text-[#57493F]">
                  รหัสผ่านแอดมิน (รหัสสำหรับทดสอบ: 2026)
                </label>
                <input
                  id="admin-pin"
                  type="password"
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    if (pinError) setPinError('');
                  }}
                  placeholder="กรอกรหัส 2026"
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#DFD2C3] text-sm text-[#2A231E] focus:outline-none focus:ring-2 focus:ring-[#9E340E]"
                />
                {pinError && <p className="text-xs font-medium text-red-600">{pinError}</p>}
              </div>
              <button
                type="submit"
                className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#9E340E] hover:bg-[#842909] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                เข้าสู่ระบบผู้ดูแล
              </button>
            </form>
          ) : activeTab === 'registrations' ? (
            <div className="space-y-6">
              {/* Summary KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-[#FFF6EC] border border-[#FAD6AF] p-4">
                  <p className="text-xs font-medium text-[#9A4215]">ยอดแจ้งความประสงค์ทั้งหมด</p>
                  <p className="mt-1 text-2xl font-bold text-[#2A231E] tabular-nums">
                    {registrations.length.toLocaleString()} รายการ
                  </p>
                </div>
                <div className="rounded-2xl bg-[#EFFCF5] border border-[#BEEFD4] p-4">
                  <p className="text-xs font-medium text-[#065F46]">จำนวนสำนักที่ร่วมลงชื่อ</p>
                  <p className="mt-1 text-2xl font-bold text-[#2A231E] tabular-nums">
                    {sortedDepartments.length.toLocaleString()} สำนัก
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F7F3FF] border border-[#DFD2FC] p-4">
                  <p className="text-xs font-medium text-[#5B21B6]">โครงการที่เปิดรับทั้งหมด</p>
                  <p className="mt-1 text-2xl font-bold text-[#2A231E] tabular-nums">
                    {activeProjects.length.toLocaleString()} โครงการ
                  </p>
                </div>
              </div>

              {/* Department Breakdown + Project Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="rounded-2xl bg-[#FAF6F0] border border-[#EAE0D5] p-4">
                  <h4 className="text-xs font-bold text-[#57493F] mb-3">
                    สรุปยอดแยกตามสำนัก ({sortedDepartments.length} สำนัก)
                  </h4>
                  {sortedDepartments.length === 0 ? (
                    <p className="text-xs text-[#8C7B6E]">ยังไม่มีข้อมูลสำนักที่ลงชื่อ</p>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {sortedDepartments.map(([dept, count]) => (
                        <div
                          key={dept}
                          className="rounded-xl bg-white border border-[#EAE0D5] px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-medium text-[#2A231E] truncate">{dept}</span>
                          <span className="font-bold text-[#9E340E] tabular-nums shrink-0">
                            {count} ครั้ง
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-[#FAF6F0] border border-[#EAE0D5] p-4">
                  <h4 className="text-xs font-bold text-[#57493F] mb-3">
                    สรุปยอดแยกตามโครงการรายเดือน
                  </h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {activeProjects.map((proj) => {
                      const count = registrations.filter((r) => r.projectId === proj.id).length;
                      return (
                        <div
                          key={proj.id}
                          className="rounded-xl bg-white border border-[#EAE0D5] px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-[#9E340E] mr-1.5">{proj.monthName}</span>
                            <span className="text-[#2A231E] truncate">{proj.title}</span>
                          </div>
                          <span className="font-bold text-[#065F46] tabular-nums shrink-0">
                            {count} รายการ
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Filter & CSV Export */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#8C7B6E] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                      <input
                        type="text"
                        value={deptSearch}
                        onChange={(e) => setDeptSearch(e.target.value)}
                        placeholder="ค้นหาชื่อสำนัก..."
                        className="min-h-[38px] pl-8 pr-3 py-1 rounded-xl bg-white border border-[#DFD2C3] text-xs text-[#2A231E] placeholder:text-[#A8988B] focus:outline-none focus:ring-2 focus:ring-[#9E340E]"
                      />
                    </div>
                    <select
                      aria-label="กรองตามโครงการ"
                      value={filterProject}
                      onChange={(e) => setFilterProject(e.target.value)}
                      className="min-h-[38px] px-3 py-1 rounded-xl bg-white border border-[#DFD2C3] text-xs font-medium text-[#2A231E]"
                    >
                      <option value="all">ทุกโครงการ</option>
                      {activeProjects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.monthName} · {p.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={filteredRegistrations.length === 0}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#0B5D42] hover:bg-[#084933] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>ดาวน์โหลด CSV</span>
                  </button>
                </div>

                {filteredRegistrations.length === 0 ? (
                  <div className="rounded-2xl bg-[#FAF6F0] border border-dashed border-[#DFD2C3] p-6 text-center text-xs text-[#7A685B]">
                    ไม่พบรายการลงชื่อตามเงื่อนไขที่ค้นหา
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-[#EAE0D5]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#FAF4EE] text-[#57493F] border-b border-[#EAE0D5]">
                          <th className="py-2.5 px-3.5 font-semibold">เดือน / โครงการ</th>
                          <th className="py-2.5 px-3.5 font-semibold">สำนัก</th>
                          <th className="py-2.5 px-3.5 font-semibold">ความประสงค์</th>
                          <th className="py-2.5 px-3.5 font-semibold">เวลาที่ส่ง</th>
                          <th className="py-2.5 px-3.5 font-semibold text-right">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0E8DE] bg-white">
                        {filteredRegistrations.map((reg) => (
                          <tr key={reg.id} className="hover:bg-[#FFFDF9]">
                            <td className="py-2.5 px-3.5">
                              <span className="font-semibold text-[#9E340E]">{reg.monthName}</span>
                              <div className="text-[#57493F]">{reg.projectTitle}</div>
                            </td>
                            <td className="py-2.5 px-3.5 font-semibold text-[#2A231E]">
                              {reg.department}
                            </td>
                            <td className="py-2.5 px-3.5 text-emerald-700 font-medium">
                              {reg.interested ? 'สนใจเข้าร่วมโครงการ' : '-'}
                            </td>
                            <td className="py-2.5 px-3.5 text-[#7A685B] tabular-nums whitespace-nowrap">
                              {new Date(reg.submittedAt).toLocaleDateString('th-TH', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </td>
                            <td className="py-2.5 px-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => onDeleteRegistration(reg.id)}
                                aria-label={`ลบข้อมูลของ ${reg.department}`}
                                className="p-1.5 rounded-lg text-[#8C7B6E] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'projects' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Month selector list */}
              <div className="lg:col-span-4 space-y-1.5">
                <p className="text-xs font-bold text-[#57493F] mb-2">เลือกเดือนที่ต้องการแก้ไข / ประกาศ</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1.5 max-h-[540px] overflow-y-auto pr-1">
                  {projects.map((p) => {
                    const selected = p.id === editingProjectId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setEditingProjectId(p.id)}
                        className={`text-left px-3.5 py-2.5 rounded-xl border text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          selected
                            ? 'bg-[#2A231E] border-[#2A231E] text-white'
                            : 'bg-[#FAF6F0] border-[#EAE0D5] text-[#2A231E] hover:bg-[#F3ECE2]'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="font-bold">{p.monthName}</span>
                          <p className={`truncate text-[11px] ${selected ? 'text-white/80' : 'text-[#6B5E54]'}`}>
                            {p.title}
                          </p>
                        </div>
                        <span
                          className={`text-[10px] font-semibold shrink-0 text-right ${
                            p.submissionsClosed
                              ? selected
                                ? 'text-rose-300'
                                : 'text-[#9E340E]'
                              : p.status === 'active'
                              ? selected
                                ? 'text-emerald-300'
                                : 'text-emerald-700'
                              : selected
                              ? 'text-amber-200'
                              : 'text-[#8C7B6E]'
                          }`}
                        >
                          {p.submissionsClosed
                            ? 'ปิดรับลงชื่อ'
                            : p.status === 'active'
                            ? 'เปิดรับ'
                            : 'รอประกาศ'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Project editor form with Image & Icon customization */}
              <form
                onSubmit={handleSaveProjectEdit}
                className="lg:col-span-8 rounded-2xl bg-[#FAF6F0] border border-[#EAE0D5] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-[#2A231E]">
                    แก้ไขข้อมูล &amp; รูปภาพ · เดือน{projects.find((p) => p.id === editingProjectId)?.monthName}
                  </h4>
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-[#DFD2C3]">
                    <button
                      type="button"
                      onClick={() => setEditStatus('active')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        editStatus === 'active'
                          ? 'bg-emerald-700 text-white'
                          : 'text-[#6B5E54] hover:text-[#2A231E]'
                      }`}
                    >
                      เปิดรับโครงการ
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditStatus('upcoming')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        editStatus === 'upcoming'
                          ? 'bg-[#9E340E] text-white'
                          : 'text-[#6B5E54] hover:text-[#2A231E]'
                      }`}
                    >
                      รอประกาศ
                    </button>
                  </div>
                </div>

                {/* Submission & Q&A Lock Toggle per Month */}
                <div
                  className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    editSubmissionsClosed
                      ? 'bg-[#FFF3EF] border-[#F4C4B6]'
                      : 'bg-white border-[#E6DACB]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#2A231E]">
                      {editSubmissionsClosed ? (
                        <Lock className="w-3.5 h-3.5 text-[#9E340E] shrink-0" aria-hidden="true" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {editSubmissionsClosed
                          ? 'สถานะเดือนนี้: ปิดรับการกดสนใจเข้าร่วมและตอบคำถามแล้ว'
                          : 'สถานะเดือนนี้: เปิดให้ผู้เข้าชมกดสนใจเข้าร่วมหรือตอบคำถามได้'}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#6B5E54] leading-relaxed">
                      แม้กดปิดรับการลงชื่อและคำถาม ผู้เข้าชมยังสามารถคลิกดูรายละเอียดของโครงการเดือนนี้ได้ตามปกติ
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleSubmissionsClosed}
                    className={`min-h-[38px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                      editSubmissionsClosed
                        ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                        : 'bg-[#9E340E] hover:bg-[#842909] text-white'
                    }`}
                  >
                    {editSubmissionsClosed ? (
                      <>
                        <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>เปิดรับลงชื่อ / ตอบคำถามอีกครั้ง</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>ปิดไม่ให้กดสนใจ / ตอบคำถามเดือนนี้</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Live Visual Preview + Upload/Icon Controls */}
                <div className="rounded-2xl bg-white border border-[#E6DACB] p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row gap-4 items-center">
                    <div
                      className={`w-full sm:w-44 h-28 rounded-2xl bg-gradient-to-br ${editGradient} flex items-center justify-center overflow-hidden border border-[#EAE0D5] shrink-0`}
                    >
                      {editCustomImage.trim() ? (
                        <img
                          src={editCustomImage}
                          alt="ตัวอย่างรูปโครงการ"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <MonthIconSvg icon={editIcon} />
                      )}
                    </div>

                    <div className="flex-1 w-full space-y-2.5">
                      <p className="text-xs font-bold text-[#2A231E]">รูปภาพที่แสดงบนการ์ดโครงการ</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#2A231E] hover:bg-[#40352E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                          <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {isUploadingProjectImage
                              ? 'กำลังอัปโหลด...'
                              : accessToken
                              ? 'อัปโหลดรูปเข้า Drive'
                              : 'อัปโหลดรูปภาพ'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={isUploadingProjectImage}
                            onChange={handleImageUpload}
                            className="sr-only"
                          />
                        </label>
                        {editCustomImage && (
                          <button
                            type="button"
                            onClick={() => setEditCustomImage('')}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FAF4EE] border border-[#DFD2C3] hover:bg-[#F1E6DA] text-xs font-semibold text-[#57493F] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>กลับไปใช้ไอคอน</span>
                          </button>
                        )}
                      </div>
                      <input
                        type="url"
                        value={editCustomImage.startsWith('data:') ? '' : editCustomImage}
                        onChange={(e) => setEditCustomImage(e.target.value)}
                        placeholder={
                          editCustomImage.startsWith('data:')
                            ? 'ใช้รูปภาพที่อัปโหลดแล้ว (หรือวาง URL ใหม่เพื่อแทนที่)'
                            : 'หรือวางลิงก์รูปภาพ (URL) ที่ต้องการแสดง'
                        }
                        className="w-full min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FAF6F0] border border-[#DFD2C3] text-xs text-[#2A231E] placeholder:text-[#9A8A7D]"
                      />
                      {imageUploadError && (
                        <p className="text-xs font-medium text-red-600">{imageUploadError}</p>
                      )}
                    </div>
                  </div>

                  {/* Preset Icons & Pastel Gradient Colors */}
                  <div className="pt-3 border-t border-[#F0E8DE] grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <p className="text-[11px] font-semibold text-[#6B5E54] mb-1.5">
                        เลือกไอคอน (กรณีไม่ใส่รูปภาพ)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {PROJECT_ICON_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setEditIcon(opt.id);
                              setEditCustomImage('');
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                              !editCustomImage && editIcon === opt.id
                                ? 'bg-[#9E340E] border-[#9E340E] text-white'
                                : 'bg-[#FAF6F0] border-[#E5D8C9] text-[#4A3F37] hover:border-[#C9A791]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="text-[11px] font-semibold text-[#6B5E54] mb-1.5">
                        โทนสีพื้นหลังหัวการ์ด
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {PROJECT_GRADIENT_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setEditGradient(preset.gradientClass)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                              editGradient === preset.gradientClass
                                ? 'bg-[#2A231E] border-[#2A231E] text-white'
                                : 'bg-[#FAF6F0] border-[#E5D8C9] text-[#4A3F37]'
                            }`}
                          >
                            <span
                              className={`w-3 h-3 rounded-full bg-gradient-to-br ${preset.gradientClass} border border-black/10`}
                              aria-hidden="true"
                            />
                            <span>{preset.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="edit-proj-title" className="block text-xs font-semibold text-[#57493F] mb-1">
                    ชื่อโครงการ
                  </label>
                  <input
                    id="edit-proj-title"
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C3] text-sm text-[#2A231E]"
                  />
                </div>

                <div>
                  <label htmlFor="edit-proj-short" className="block text-xs font-semibold text-[#57493F] mb-1">
                    คำอธิบายสั้น (แสดงบนการ์ดปฏิทิน)
                  </label>
                  <input
                    id="edit-proj-short"
                    type="text"
                    value={editShortDesc}
                    onChange={(e) => setEditShortDesc(e.target.value)}
                    className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C3] text-sm text-[#2A231E]"
                  />
                </div>

                <div>
                  <label htmlFor="edit-proj-full" className="block text-xs font-semibold text-[#57493F] mb-1">
                    รายละเอียดเต็ม
                  </label>
                  <textarea
                    id="edit-proj-full"
                    rows={2}
                    value={editFullDesc}
                    onChange={(e) => setEditFullDesc(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C3] text-sm text-[#2A231E] resize-none"
                  />
                </div>

                <div>
                  <label htmlFor="edit-proj-goal" className="block text-xs font-semibold text-[#57493F] mb-1">
                    เป้าหมายความตั้งใจร่วมกัน
                  </label>
                  <input
                    id="edit-proj-goal"
                    type="text"
                    value={editGoal}
                    onChange={(e) => setEditGoal(e.target.value)}
                    placeholder="เช่น เป้าหมายรวม 500 ชิ้น..."
                    className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-[#DFD2C3] text-sm text-[#2A231E]"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  {projectSavedToast ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      บันทึกข้อมูลและรูปภาพลงปฏิทินแล้ว
                    </span>
                  ) : (
                    <span className="text-xs text-[#7A685B]">การเปลี่ยนแปลงจะมีผลบนปฏิทินทันที</span>
                  )}

                  <button
                    type="submit"
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-[#9E340E] hover:bg-[#842909] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    บันทึกการแก้ไขโครงการ
                  </button>
                </div>
              </form>
            </div>
          ) : activeTab === 'community' ? (
            <div className="space-y-6">
              {/* Sub-header */}
              <div className="rounded-2xl bg-[#FAF6F0] border border-[#EAE0D5] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-[#2A231E]">
                    คลังข้อความทั้งหมดในฟีเจอร์ที่ 3 (เซียมซีใจฟู {SEAMSI_SLIPS.length} ใบ) และฟีเจอร์ที่ 4 (โหลสุ่มข้อความ {INITIAL_JAR_MESSAGES.length + userJarNotes.length} ข้อความ) รวมถึงไอเดียชุมชน
                  </h4>
                  <p className="text-xs text-[#6B5E54] mt-0.5">
                    ตรวจสอบ ค้นหา และจัดการข้อความทั้งหมดที่แสดงผลในกิจกรรมเติมพลังใจประจำวัน
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                {/* Feature 3: SeamSi Slips (SEAMSI_SLIPS - 50 ใบ) */}
                <div className="space-y-3.5 lg:col-span-1">
                  <div className="flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-[#0B5D42]" aria-hidden="true" />
                    <h4 className="text-sm font-bold text-[#2A231E]">
                      ฟีเจอร์ที่ 3: เซียมซีใจฟู ({SEAMSI_SLIPS.length} ใบ)
                    </h4>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#8C7B6E] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      type="text"
                      value={seamsiSearch}
                      onChange={(e) => setSeamsiSearch(e.target.value)}
                      placeholder="ค้นหาเลขใบ หรือข้อความเซียมซี..."
                      className="w-full min-h-[36px] pl-8 pr-3 py-1 rounded-xl bg-white border border-[#DFD2C3] text-xs text-[#2A231E] placeholder:text-[#9A8A7D]"
                    />
                  </div>

                  <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                    {SEAMSI_SLIPS.filter((slip) => {
                      const q = seamsiSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        String(slip.number).includes(q) ||
                        slip.title.toLowerCase().includes(q) ||
                        slip.meaning.toLowerCase().includes(q) ||
                        slip.poem.some((line) => line.toLowerCase().includes(q))
                      );
                    }).map((slip) => (
                      <div
                        key={slip.number}
                        className="rounded-xl bg-[#EFFCF5] border border-[#BEE2CE] p-3.5 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#0B5D42] tabular-nums">
                            ใบที่ {slip.number} · {slip.title}
                          </span>
                          <span className="text-[11px] font-semibold text-emerald-800 shrink-0">
                            {slip.blessingLevel}
                          </span>
                        </div>
                        <div className="bg-white/75 rounded-lg p-2 text-[#2A231E] font-medium space-y-0.5">
                          {slip.poem.map((line, idx) => (
                            <p key={idx} className="text-[11px]">{line}</p>
                          ))}
                        </div>
                        <p className="text-[#3A302A]"><strong className="text-[#0B5D42]">คำทำนาย:</strong> {slip.meaning}</p>
                        <p className="text-[#3A302A]"><strong className="text-[#0B5D42]">กิจวัตรใจฟู:</strong> {slip.dailyKindness}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Feature 4: Jar Messages (100 ข้อความมาตรฐาน + userJarNotes) */}
                <div className="space-y-3.5 lg:col-span-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MessageSquareHeart className="w-4 h-4 text-[#9E340E]" aria-hidden="true" />
                      <h4 className="text-sm font-bold text-[#2A231E]">
                        ฟีเจอร์ที่ 4: โหลสุ่มข้อความ ({INITIAL_JAR_MESSAGES.length + userJarNotes.length})
                      </h4>
                    </div>
                  </div>

                  {/* Add official note form */}
                  <form
                    onSubmit={handleAddOfficialJarNote}
                    className="rounded-2xl bg-[#FFF6EC] border border-[#FAD6AF] p-3.5 space-y-2.5"
                  >
                    <p className="text-xs font-bold text-[#9A4215]">
                      เพิ่มข้อความกำลังใจในนามทีมงาน
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {(['ให้กำลังใจ', 'คำชื่นชม', 'คำขอบคุณ'] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setAdminNoteCat(cat)}
                          className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                            adminNoteCat === cat
                              ? 'bg-[#9E340E] text-white'
                              : 'bg-white text-[#57493F] border border-[#EADBC9]'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={adminNoteMsg}
                        onChange={(e) => setAdminNoteMsg(e.target.value)}
                        placeholder="พิมพ์ข้อความ..."
                        className="flex-1 min-h-[36px] px-3 py-1 rounded-xl bg-white border border-[#DFD2C3] text-xs text-[#2A231E]"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1 rounded-xl bg-[#9E340E] hover:bg-[#842909] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        เพิ่ม
                      </button>
                    </div>
                  </form>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#8C7B6E] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      type="text"
                      value={jarSearch}
                      onChange={(e) => setJarSearch(e.target.value)}
                      placeholder="ค้นหาข้อความในโหลกำลังใจ..."
                      className="w-full min-h-[36px] pl-8 pr-3 py-1 rounded-xl bg-white border border-[#DFD2C3] text-xs text-[#2A231E] placeholder:text-[#9A8A7D]"
                    />
                  </div>

                  <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                    {/* User / Admin custom notes */}
                    {userJarNotes
                      .filter((note) => {
                        const q = jarSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          note.message.toLowerCase().includes(q) ||
                          note.category.toLowerCase().includes(q) ||
                          note.sender.toLowerCase().includes(q)
                        );
                      })
                      .map((note) => (
                        <div
                          key={note.id}
                          className="rounded-xl bg-[#FFF9F5] border border-[#F6D8BC] p-3 text-xs space-y-1 relative"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[#9E340E]">{note.category} (กำหนดเอง)</span>
                            <button
                              type="button"
                              onClick={() => onDeleteJarNote(note.id)}
                              aria-label="ลบข้อความ"
                              className="p-1 rounded text-[#8C7B6E] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="text-[#2A231E] font-medium">{note.message}</p>
                          {note.subtext && <p className="text-[11px] text-[#7A685B]">{note.subtext}</p>}
                          <p className="text-[10px] text-[#9A8A7D]">{note.sender}</p>
                        </div>
                      ))}

                    {/* Initial Jar Messages (100 messages) */}
                    {INITIAL_JAR_MESSAGES.filter((msg) => {
                      const q = jarSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        msg.id.toLowerCase().includes(q) ||
                        msg.message.toLowerCase().includes(q) ||
                        msg.category.toLowerCase().includes(q) ||
                        msg.subtext.toLowerCase().includes(q)
                      );
                    }).map((msg) => (
                      <div
                        key={msg.id}
                        className="rounded-xl bg-[#FAF6F0] border border-[#EAE0D5] p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#54229E]">{msg.category} (มาตรฐาน)</span>
                          <span className="text-[10px] text-[#8C7B6E] tabular-nums">{msg.id}</span>
                        </div>
                        <p className="text-[#2A231E]">{msg.message}</p>
                        {msg.subtext && <p className="text-[11px] text-[#6B5E54]">{msg.subtext}</p>}
                        <p className="text-[10px] text-[#9A8A7D]">{msg.sender}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Submitted Project Ideas */}
                <div className="space-y-3.5 lg:col-span-1">
                  <div className="flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-[#9E340E]" aria-hidden="true" />
                    <h4 className="text-sm font-bold text-[#2A231E]">
                      ไอเดียโครงการจากผู้ใช้ ({ideas.length})
                    </h4>
                  </div>
                  {ideas.length === 0 ? (
                    <div className="rounded-2xl bg-[#FAF6F0] border border-dashed border-[#DFD2C3] p-6 text-center text-xs text-[#7A685B]">
                      ยังไม่มีไอเดียที่ผู้ใช้เสนอเข้ามาสำหรับเดือนที่รอประกาศ
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                      {ideas.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl bg-[#FAF6F0] border border-[#EAE0D5] p-3.5 space-y-2 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[#9E340E]">เดือน{item.monthName}</span>
                            <button
                              type="button"
                              onClick={() => onDeleteIdea(item.id)}
                              aria-label="ลบไอเดียนี้"
                              className="p-1 rounded text-[#8C7B6E] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="text-[#2A231E]">{item.idea}</p>
                          <p className="text-[10px] text-[#8C7B6E] tabular-nums">
                            {new Date(item.submittedAt).toLocaleDateString('th-TH', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : activeTab === 'wellness' ? (
            <div className="space-y-6">
              {/* Header & Sync Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl bg-[#FAF6F0] border border-[#EAE0D5] p-4">
                <div>
                  <h4 className="text-sm font-bold text-[#2A231E]">
                    ฐานข้อมูลสถิติพื้นที่เติมพลังใจประจำวัน
                  </h4>
                  <p className="text-xs text-[#6B5E54] mt-0.5">
                    บันทึกยอดการใช้งานทั้ง 4 กิจกรรมรายวัน พร้อมประวัติการใช้งานล่าสุดในฐานข้อมูล Firestore
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isCloudAdmin && pendingWellnessSyncCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void onSyncPendingWellnessStats()}
                      disabled={isLoadingWellnessStats}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#9E340E] hover:bg-[#842909] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>ซิงก์ยอดค้าง ({pendingWellnessSyncCount})</span>
                    </button>
                  )}

                  {isCloudAdmin && (
                    <button
                      type="button"
                      onClick={() => void onRefreshWellnessStats()}
                      disabled={isLoadingWellnessStats}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white border border-[#DFD2C3] hover:bg-[#F3ECE2] text-xs font-semibold text-[#2A231E] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isLoadingWellnessStats ? 'animate-spin' : ''}`} aria-hidden="true" />
                      <span>รีเฟรชข้อมูล</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleExportWellnessToSheet()}
                    disabled={isExportingWellnessSheet || wellnessDailyStats.length === 0}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#54229E] hover:bg-[#43197E] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Download className={`w-3.5 h-3.5 ${isExportingWellnessSheet ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>{isExportingWellnessSheet ? 'กำลังส่งออก...' : 'ส่งออกไปยัง Google Sheet'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const header = ['วันที่', 'โหลกำลังใจ', 'เซียมซีใจฟู', 'เช็คสีมงคล', 'เช็คดวงในแต่ละวัน', 'รวมทั้งหมด'];
                      const rows = wellnessDailyStats.map((row) => [
                        row.dateKey,
                        row.jarCount,
                        row.seamsiCount,
                        row.colorCount,
                        row.horoscopeCount,
                        row.totalCount,
                      ]);
                      const csv = '\uFEFF' + [header, ...rows].map((r) => r.join(',')).join('\n');
                      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `wellness-daily-stats-${new Date().toISOString().slice(0, 10)}.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    disabled={wellnessDailyStats.length === 0}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0B5D42] hover:bg-[#084933] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>ดาวน์โหลด CSV</span>
                  </button>
                </div>
              </div>

              {wellnessSheetMsg && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 flex items-center justify-between">
                  <span>{wellnessSheetMsg}</span>
                  {workspaceConfig?.spreadsheetUrl && (
                    <a
                      href={workspaceConfig.spreadsheetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold underline hover:text-emerald-900 ml-2"
                    >
                      เปิด Google Sheet
                    </a>
                  )}
                </div>
              )}
              {wellnessSheetError && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                  {wellnessSheetError}
                </div>
              )}

              {/* 4-Feature Cumulative KPIs */}
              {(() => {
                const dbSum = wellnessDailyStats.reduce(
                  (acc, row) => ({
                    jar: acc.jar + row.jarCount,
                    color: acc.color + row.colorCount,
                    seamsi: acc.seamsi + row.seamsiCount,
                    horoscope: acc.horoscope + row.horoscopeCount,
                    total: acc.total + row.totalCount,
                  }),
                  { jar: 0, color: 0, seamsi: 0, horoscope: 0, total: 0 }
                );
                const featureCards: Array<{ key: WellnessFeatureType; count: number; dbCount: number }> = [
                  { key: 'jar', count: wellnessCounts.jar, dbCount: dbSum.jar },
                  { key: 'seamsi', count: wellnessCounts.seamsi, dbCount: dbSum.seamsi },
                  { key: 'color', count: wellnessCounts.color, dbCount: dbSum.color },
                  { key: 'horoscope', count: wellnessCounts.horoscope, dbCount: dbSum.horoscope },
                ];
                const maxDb = Math.max(1, ...featureCards.map((c) => c.dbCount));

                return (
                  <>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                      {featureCards.map((fc) => {
                        const meta = WELLNESS_FEATURE_META[fc.key];
                        return (
                          <div
                            key={fc.key}
                            className="rounded-2xl border border-[#EAE0D5] p-4"
                            style={{ backgroundColor: meta.bg }}
                          >
                            <p className="text-xs font-semibold" style={{ color: meta.color }}>
                              {meta.label}
                            </p>
                            <p className="mt-1 text-2xl font-bold text-[#2A231E] tabular-nums">
                              {fc.dbCount.toLocaleString()} ครั้ง
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#7A685B] tabular-nums">
                              ยอดรวมหน้าเว็บ: {fc.count.toLocaleString()}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    {/* Feature Share Bar Chart */}
                    <div className="rounded-2xl bg-white border border-[#EAE0D5] p-4 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#2A231E]">
                          สัดส่วนการใช้งานที่บันทึกในฐานข้อมูล (รวม {dbSum.total.toLocaleString()} ครั้ง)
                        </span>
                        <span className="text-[#7A685B]">
                          {isCloudAdmin ? 'เชื่อมต่อ Firestore แล้ว' : 'กำลังเก็บในเครื่อง (เข้าสู่ระบบ Google เพื่อซิงก์คลาวด์)'}
                        </span>
                      </div>
                      <div className="space-y-2.5">
                        {featureCards.map((fc) => {
                          const meta = WELLNESS_FEATURE_META[fc.key];
                          const pct = dbSum.total > 0 ? Math.round((fc.dbCount / dbSum.total) * 100) : 0;
                          const widthPct = dbSum.total > 0 ? Math.max(4, Math.round((fc.dbCount / maxDb) * 100)) : 0;
                          return (
                            <div key={fc.key} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-[#2A231E]">{meta.label}</span>
                                <span className="font-semibold tabular-nums text-[#57493F]">
                                  {fc.dbCount.toLocaleString()} ครั้ง ({pct}%)
                                </span>
                              </div>
                              <div className="h-2.5 w-full rounded-full bg-[#F4EFE8] overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{ width: `${widthPct}%`, backgroundColor: meta.color }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                );
              })()}

              {/* Daily Table & Activity Logs */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7 space-y-2.5">
                  <h4 className="text-xs font-bold text-[#57493F]">
                    สถิติรายวัน ({wellnessDailyStats.length} วัน)
                  </h4>
                  {wellnessDailyStats.length === 0 ? (
                    <div className="rounded-2xl bg-[#FAF6F0] border border-dashed border-[#DFD2C3] p-6 text-center text-xs text-[#7A685B]">
                      ยังไม่มีสถิติรายวันที่บันทึกไว้ ลองใช้งานกิจกรรมทั้ง 4 อย่างในหน้าแรกแล้วกลับมาตรวจสอบ
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-2xl border border-[#EAE0D5]">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#FAF4EE] text-[#57493F] border-b border-[#EAE0D5]">
                            <th className="py-2.5 px-3 font-semibold">วันที่</th>
                            <th className="py-2.5 px-2.5 font-semibold text-right">โหล</th>
                            <th className="py-2.5 px-2.5 font-semibold text-right">เซียมซี</th>
                            <th className="py-2.5 px-2.5 font-semibold text-right">สีมงคล</th>
                            <th className="py-2.5 px-2.5 font-semibold text-right">เช็คดวง</th>
                            <th className="py-2.5 px-2.5 font-semibold text-right">รวม</th>
                            <th className="py-2.5 px-2.5 font-semibold text-right">ลบ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0E8DE] bg-white">
                          {wellnessDailyStats.map((row) => (
                            <tr key={row.dateKey} className="hover:bg-[#FFFDF9]">
                              <td className="py-2 px-3 font-semibold text-[#2A231E] tabular-nums whitespace-nowrap">
                                {row.dateKey}
                              </td>
                              <td className="py-2 px-2.5 text-right tabular-nums text-[#9E340E]">
                                {row.jarCount}
                              </td>
                              <td className="py-2 px-2.5 text-right tabular-nums text-[#0B5D42]">
                                {row.seamsiCount}
                              </td>
                              <td className="py-2 px-2.5 text-right tabular-nums text-[#54229E]">
                                {row.colorCount}
                              </td>
                              <td className="py-2 px-2.5 text-right tabular-nums text-[#C94A38]">
                                {row.horoscopeCount}
                              </td>
                              <td className="py-2 px-2.5 text-right font-bold tabular-nums text-[#2A231E]">
                                {row.totalCount}
                              </td>
                              <td className="py-2 px-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => onDeleteWellnessStatDate(row.dateKey)}
                                  aria-label={`ลบสถิติวันที่ ${row.dateKey}`}
                                  className="p-1 rounded-lg text-[#8C7B6E] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 space-y-2.5">
                  <h4 className="text-xs font-bold text-[#57493F]">
                    ประวัติการใช้งานล่าสุด ({wellnessActivityLogs.length} รายการ)
                  </h4>
                  {wellnessActivityLogs.length === 0 ? (
                    <div className="rounded-2xl bg-[#FAF6F0] border border-dashed border-[#DFD2C3] p-6 text-center text-xs text-[#7A685B]">
                      ยังไม่มีประวัติการใช้งานล่าสุด
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                      {wellnessActivityLogs.slice(0, 40).map((log) => {
                        const meta = WELLNESS_FEATURE_META[log.featureType];
                        return (
                          <div
                            key={log.id}
                            className="rounded-xl bg-[#FAF6F0] border border-[#EAE0D5] px-3.5 py-2.5 flex items-start justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold" style={{ color: meta.color }}>
                                  {meta.label}
                                </span>
                                <span className="text-[#A8988B]">·</span>
                                <span className="text-[11px] text-[#7A685B] tabular-nums">
                                  {log.dateKey}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[#2A231E] truncate">{log.detailLabel}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onDeleteWellnessLog(log.id)}
                              aria-label="ลบประวัติรายการนี้"
                              className="p-1 rounded-lg text-[#8C7B6E] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <SharedWorkspaceHub
              embedded
              isCheckingAuth={isCheckingAuth}
              needsAuth={needsAuth}
              user={authUser}
              accessToken={accessToken}
              isLoggingIn={isLoggingIn}
              authNotice={authNotice}
              isAdmin={isCloudAdmin}
              sharedItems={sharedItems}
              isLoadingItems={isLoadingItems}
              workspaceConfig={workspaceConfig}
              projects={projects}
              registrations={registrations}
              ideas={ideas}
              wellnessDailyStats={wellnessDailyStats}
              onSignIn={onGoogleSignIn}
              onSignOut={onGoogleSignOut}
              onAuthExpired={onAuthExpired}
              onCreateSharedItem={onCreateSharedItem}
              onDeleteSharedItem={onDeleteSharedItem}
              onSaveWorkspaceConfig={onSaveWorkspaceConfig}
              onRefreshSharedItems={onRefreshSharedItems}
            />
          )}
        </div>
      </div>
    </div>
  );
};
