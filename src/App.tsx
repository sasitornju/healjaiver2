import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Volume2, VolumeX, ArrowDown, ShieldCheck, Share2, Check } from 'lucide-react';
import {
  BIRTH_DAY_PROFILES,
  GIVE_GROW_PROJECTS,
  INITIAL_ADMIN_REGISTRATIONS,
  INITIAL_JAR_MESSAGES,
  LUCKY_COLORS_2569,
  SEAMSI_SLIPS,
  getLocalDateKey,
  type DailyHoroscopeReading,
  type DayOfWeekIndex,
  type GiveGrowProject,
  type GiveGrowRegistration,
  type JarMessage,
} from './data/kindnessData';
import { InteractiveTriad } from './components/InteractiveTriad';
import { DrawResultModal, type ActiveDrawResult } from './components/DrawResultModal';
import { GiveGrowCalendar } from './components/GiveGrowCalendar';
import { ProjectModal } from './components/ProjectModal';
import { LuckyColorModal } from './components/LuckyColorModal';
import { HoroscopeLuckyNumberModal } from './components/HoroscopeLuckyNumberModal';
import { AdminModal, type SubmittedIdeaRecord } from './components/AdminModal';
import {
  ActivityRevealOverlay,
  type ActivityRevealPayload,
} from './components/ActivityRevealOverlay';
import { playBambooShake, playSoftChime } from './utils/soundFx';
import {
  clearCachedToken,
  googleSignIn,
  initAuth,
  isAdminUser,
  logout,
} from './services/firebase';
import {
  createIdeaInDb,
  createRegistrationInDb,
  createSharedItem,
  createWellnessActivityLogInDb,
  deleteIdeaFromDb,
  deleteRegistrationFromDb,
  deleteSharedItemFromDb,
  deleteWellnessActivityLogFromDb,
  deleteWellnessDailyStatFromDb,
  fetchAdminIdeasFromDb,
  fetchAdminRegistrationsFromDb,
  fetchPublicProjects,
  fetchSharedItems,
  fetchUserWorkspaceConfig,
  fetchWellnessActivityLogsFromDb,
  fetchWellnessDailyStatsFromDb,
  incrementWellnessDailyStatInDb,
  saveProjectOverride,
  saveUserWorkspaceConfig,
  type SharedCategory,
  type SharedItem,
  type UserWorkspaceConfig,
  type WellnessActivityLog,
  type WellnessDailyStat,
  type WellnessFeatureType,
} from './services/firestoreDb';

interface WellnessCounts {
  jar: number;
  color: number;
  seamsi: number;
  horoscope: number;
}

interface PendingWellnessSync {
  byDate: Record<string, WellnessCounts>;
  logs: Array<{
    dateKey: string;
    featureType: WellnessFeatureType;
    detailLabel: string;
  }>;
}

const DEFAULT_COUNTS: WellnessCounts = {
  jar: 188,
  color: 174,
  seamsi: 210,
  horoscope: 112,
};

const EMPTY_PENDING_SYNC: PendingWellnessSync = {
  byDate: {},
  logs: [],
};

const STORAGE_KEYS = {
  counts: 'songjai_draw_counts_v3',
  userJarNotes: 'songjai_user_jar_notes_v1',
  latestHoroscope: 'songjai_latest_horoscope_v1',
  projects: 'songjai_give_grow_projects_v1',
  adminRegistrations: 'songjai_admin_registrations_v2',
  adminIdeas: 'songjai_admin_ideas_v1',
  soundEnabled: 'songjai_sound_enabled_v1',
  wellnessDailyStats: 'songjai_wellness_daily_stats_v1',
  wellnessActivityLogs: 'songjai_wellness_activity_logs_v1',
  pendingWellnessSync: 'songjai_wellness_pending_sync_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function readWellnessCounts(): WellnessCounts {
  const parsed = readStorage<Partial<WellnessCounts>>(STORAGE_KEYS.counts, DEFAULT_COUNTS);
  return {
    jar: typeof parsed.jar === 'number' && Number.isFinite(parsed.jar) ? parsed.jar : DEFAULT_COUNTS.jar,
    color: typeof parsed.color === 'number' && Number.isFinite(parsed.color) ? parsed.color : DEFAULT_COUNTS.color,
    seamsi: typeof parsed.seamsi === 'number' && Number.isFinite(parsed.seamsi) ? parsed.seamsi : DEFAULT_COUNTS.seamsi,
    horoscope:
      typeof parsed.horoscope === 'number' && Number.isFinite(parsed.horoscope)
        ? parsed.horoscope
        : DEFAULT_COUNTS.horoscope,
  };
}

export default function App() {
  const [counts, setCounts] = useState<WellnessCounts>(() => readWellnessCounts());
  const [userJarNotes, setUserJarNotes] = useState<JarMessage[]>(() =>
    readStorage(STORAGE_KEYS.userJarNotes, [])
  );
  const [latestHoroscope, setLatestHoroscope] = useState<DailyHoroscopeReading | null>(() =>
    readStorage(STORAGE_KEYS.latestHoroscope, null)
  );
  const [projects, setProjects] = useState<GiveGrowProject[]>(() =>
    readStorage(STORAGE_KEYS.projects, GIVE_GROW_PROJECTS)
  );
  const [adminRegistrations, setAdminRegistrations] = useState<GiveGrowRegistration[]>(() =>
    readStorage(STORAGE_KEYS.adminRegistrations, INITIAL_ADMIN_REGISTRATIONS)
  );
  const [adminIdeas, setAdminIdeas] = useState<SubmittedIdeaRecord[]>(() =>
    readStorage(STORAGE_KEYS.adminIdeas, [])
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    readStorage(STORAGE_KEYS.soundEnabled, true)
  );

  // Daily Wellness Database Cache & Pending Queue
  const [wellnessDailyStats, setWellnessDailyStats] = useState<WellnessDailyStat[]>(() =>
    readStorage(STORAGE_KEYS.wellnessDailyStats, [])
  );
  const [wellnessActivityLogs, setWellnessActivityLogs] = useState<WellnessActivityLog[]>(() =>
    readStorage(STORAGE_KEYS.wellnessActivityLogs, [])
  );
  const [pendingWellnessSync, setPendingWellnessSync] = useState<PendingWellnessSync>(() =>
    readStorage(STORAGE_KEYS.pendingWellnessSync, EMPTY_PENDING_SYNC)
  );
  const [isLoadingWellnessStats, setIsLoadingWellnessStats] = useState(false);

  // Firebase Auth & Google Workspace OAuth State (in-memory token only)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Firestore Workspace & Gallery State
  const [sharedItems, setSharedItems] = useState<SharedItem[]>([]);
  const [isLoadingItems, setIsLoadingItems] = useState(false);
  const [workspaceConfig, setWorkspaceConfig] = useState<UserWorkspaceConfig | null>(null);

  // Modal & Animation State
  const [isJarShaking, setIsJarShaking] = useState(false);
  const [isSeamSiShaking, setIsSeamSiShaking] = useState(false);
  const [activeDraw, setActiveDraw] = useState<ActiveDrawResult | null>(null);
  const [isLuckyColorOpen, setIsLuckyColorOpen] = useState(false);
  const [luckyColorInitialDay, setLuckyColorInitialDay] = useState<DayOfWeekIndex>(
    () => new Date().getDay() as DayOfWeekIndex
  );
  const [isHoroscopeOpen, setIsHoroscopeOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<GiveGrowProject | null>(null);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [launchingActivity, setLaunchingActivity] = useState<ActivityRevealPayload | null>(null);
  const [isRevealExiting, setIsRevealExiting] = useState(false);

  const lastJarIdRef = useRef<string | null>(null);
  const lastSeamSiRef = useRef<number | null>(null);
  const activeTimersRef = useRef<number[]>([]);
  const pendingWellnessSyncRef = useRef<PendingWellnessSync>(pendingWellnessSync);
  const isSyncingWellnessRef = useRef(false);
  const pendingRevealRef = useRef<{
    enterTimerId: number;
    exitTimerId: number | null;
    finish: () => void;
  } | null>(null);

  useEffect(() => {
    pendingWellnessSyncRef.current = pendingWellnessSync;
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.pendingWellnessSync,
        JSON.stringify(pendingWellnessSync)
      );
    } catch {
      // ignore
    }
  }, [pendingWellnessSync]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.counts, JSON.stringify(counts));
    } catch {
      // ignore
    }
  }, [counts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.userJarNotes, JSON.stringify(userJarNotes));
    } catch {
      // ignore
    }
  }, [userJarNotes]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.latestHoroscope, JSON.stringify(latestHoroscope));
    } catch {
      // ignore
    }
  }, [latestHoroscope]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.projects, JSON.stringify(projects));
    } catch {
      // ignore
    }
  }, [projects]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.adminRegistrations,
        JSON.stringify(adminRegistrations)
      );
    } catch {
      // ignore
    }
  }, [adminRegistrations]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.adminIdeas, JSON.stringify(adminIdeas));
    } catch {
      // ignore
    }
  }, [adminIdeas]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.soundEnabled, JSON.stringify(soundEnabled));
    } catch {
      // ignore
    }
  }, [soundEnabled]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.wellnessDailyStats,
        JSON.stringify(wellnessDailyStats)
      );
    } catch {
      // ignore
    }
  }, [wellnessDailyStats]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.wellnessActivityLogs,
        JSON.stringify(wellnessActivityLogs)
      );
    } catch {
      // ignore
    }
  }, [wellnessActivityLogs]);

  useEffect(() => {
    return () => {
      activeTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  // Load public Give & Grow projects from Firestore on mount when overrides exist
  useEffect(() => {
    let active = true;
    fetchPublicProjects(GIVE_GROW_PROJECTS)
      .then((loaded) => {
        if (!active) return;
        const hasOverrides = loaded.some((item, idx) => {
          const base = GIVE_GROW_PROJECTS[idx];
          return (
            item.title !== base.title ||
            item.status !== base.status ||
            item.shortDesc !== base.shortDesc ||
            item.customImageUrl !== base.customImageUrl ||
            Boolean(item.submissionsClosed) !== Boolean(base.submissionsClosed)
          );
        });
        if (hasOverrides) {
          setProjects(loaded);
        }
      })
      .catch(() => {
        // Keep local defaults if Firestore is unreachable or unseeded
      });
    return () => {
      active = false;
    };
  }, []);

  const queuePendingWellness = useCallback(
    (dateKey: string, featureType: WellnessFeatureType, detailLabel: string) => {
      setPendingWellnessSync((prev) => {
        const curDate = prev.byDate[dateKey] ?? { jar: 0, color: 0, seamsi: 0, horoscope: 0 };
        const next: PendingWellnessSync = {
          byDate: {
            ...prev.byDate,
            [dateKey]: {
              ...curDate,
              [featureType]: curDate[featureType] + 1,
            },
          },
          logs: [{ dateKey, featureType, detailLabel }, ...prev.logs].slice(0, 120),
        };
        pendingWellnessSyncRef.current = next;
        return next;
      });
    },
    []
  );

  const syncPendingWellnessStats = useCallback(async (user: User) => {
    if (!user.emailVerified || isSyncingWellnessRef.current) return;
    const snapshot = pendingWellnessSyncRef.current;
    const dateEntries = Object.entries(snapshot.byDate);
    if (dateEntries.length === 0 && snapshot.logs.length === 0) return;

    isSyncingWellnessRef.current = true;
    setIsLoadingWellnessStats(true);
    try {
      for (const [dateKey, deltas] of dateEntries) {
        await incrementWellnessDailyStatInDb(dateKey, deltas, user.uid);
      }
      for (const entry of snapshot.logs) {
        await createWellnessActivityLogInDb(
          entry.dateKey,
          entry.featureType,
          entry.detailLabel,
          user.uid
        );
      }

      // Remove synced entries while preserving any new events queued mid-flight
      setPendingWellnessSync((current) => {
        const remainingByDate: Record<string, WellnessCounts> = {};
        for (const [dk, curVals] of Object.entries(current.byDate)) {
          const syncedVals = snapshot.byDate[dk];
          if (!syncedVals) {
            remainingByDate[dk] = curVals;
          } else {
            const rem: WellnessCounts = {
              jar: Math.max(0, curVals.jar - syncedVals.jar),
              color: Math.max(0, curVals.color - syncedVals.color),
              seamsi: Math.max(0, curVals.seamsi - syncedVals.seamsi),
              horoscope: Math.max(0, curVals.horoscope - syncedVals.horoscope),
            };
            if (rem.jar + rem.color + rem.seamsi + rem.horoscope > 0) {
              remainingByDate[dk] = rem;
            }
          }
        }
        const remainingLogs = current.logs.slice(
          0,
          Math.max(0, current.logs.length - snapshot.logs.length)
        );
        const next: PendingWellnessSync = {
          byDate: remainingByDate,
          logs: remainingLogs,
        };
        pendingWellnessSyncRef.current = next;
        return next;
      });
    } catch {
      // Keep pending queue intact so user/admin can retry later
    } finally {
      isSyncingWellnessRef.current = false;
      setIsLoadingWellnessStats(false);
    }
  }, []);

  const refreshWellnessStatsFromCloud = useCallback(async (user: User | null) => {
    if (!user || !isAdminUser(user)) return;
    setIsLoadingWellnessStats(true);
    try {
      const [dbStats, dbLogs] = await Promise.all([
        fetchWellnessDailyStatsFromDb(60),
        fetchWellnessActivityLogsFromDb(100),
      ]);
      if (dbStats.length > 0) {
        setWellnessDailyStats(dbStats);
      }
      if (dbLogs.length > 0) {
        setWellnessActivityLogs(dbLogs);
      }
    } finally {
      setIsLoadingWellnessStats(false);
    }
  }, []);

  const recordWellnessEvent = useCallback(
    (featureType: WellnessFeatureType, detailLabel: string) => {
      const dateKey = getLocalDateKey();
      const nowIso = new Date().toISOString();

      setCounts((prev) => ({
        ...prev,
        [featureType]: prev[featureType] + 1,
      }));

      setWellnessDailyStats((prev) => {
        const existingIdx = prev.findIndex((item) => item.dateKey === dateKey);
        const current: WellnessDailyStat =
          existingIdx >= 0
            ? prev[existingIdx]
            : {
                dateKey,
                jarCount: 0,
                colorCount: 0,
                seamsiCount: 0,
                horoscopeCount: 0,
                totalCount: 0,
                updatedAtIso: nowIso,
              };

        const updated: WellnessDailyStat = {
          ...current,
          jarCount: current.jarCount + (featureType === 'jar' ? 1 : 0),
          colorCount: current.colorCount + (featureType === 'color' ? 1 : 0),
          seamsiCount: current.seamsiCount + (featureType === 'seamsi' ? 1 : 0),
          horoscopeCount: current.horoscopeCount + (featureType === 'horoscope' ? 1 : 0),
          totalCount: current.totalCount + 1,
          updatedAtIso: nowIso,
        };

        const nextList =
          existingIdx >= 0
            ? prev.map((item, idx) => (idx === existingIdx ? updated : item))
            : [updated, ...prev];
        return [...nextList].sort((a, b) => b.dateKey.localeCompare(a.dateKey));
      });

      const localLog: WellnessActivityLog = {
        id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        dateKey,
        featureType,
        detailLabel,
        createdAtIso: nowIso,
      };
      setWellnessActivityLogs((prev) => [localLog, ...prev].slice(0, 120));

      if (authUser && authUser.emailVerified) {
        const deltas: WellnessCounts = {
          jar: featureType === 'jar' ? 1 : 0,
          color: featureType === 'color' ? 1 : 0,
          seamsi: featureType === 'seamsi' ? 1 : 0,
          horoscope: featureType === 'horoscope' ? 1 : 0,
        };
        void Promise.all([
          incrementWellnessDailyStatInDb(dateKey, deltas, authUser.uid),
          createWellnessActivityLogInDb(dateKey, featureType, detailLabel, authUser.uid),
        ]).catch(() => {
          queuePendingWellness(dateKey, featureType, detailLabel);
        });
      } else {
        queuePendingWellness(dateKey, featureType, detailLabel);
      }
    },
    [authUser, queuePendingWellness]
  );

  const loadWorkspaceData = useCallback(
    async (signedInUser: User) => {
      setIsLoadingItems(true);
      try {
        if (signedInUser.emailVerified) {
          await syncPendingWellnessStats(signedInUser);
        }

        const [items, config] = await Promise.all([
          fetchSharedItems(50),
          fetchUserWorkspaceConfig(signedInUser.uid),
        ]);
        setSharedItems(items);
        setWorkspaceConfig(config);

        if (isAdminUser(signedInUser)) {
          const [dbRegs, dbIdeas, dbStats, dbLogs] = await Promise.all([
            fetchAdminRegistrationsFromDb(200),
            fetchAdminIdeasFromDb(200),
            fetchWellnessDailyStatsFromDb(60),
            fetchWellnessActivityLogsFromDb(100),
          ]);
          if (dbRegs.length > 0) {
            setAdminRegistrations(dbRegs);
          }
          if (dbIdeas.length > 0) {
            setAdminIdeas(dbIdeas);
          }
          if (dbStats.length > 0) {
            setWellnessDailyStats(dbStats);
          }
          if (dbLogs.length > 0) {
            setWellnessActivityLogs(dbLogs);
          }
        }
      } finally {
        setIsLoadingItems(false);
      }
    },
    [syncPendingWellnessStats]
  );

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setAuthUser(signedInUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        void loadWorkspaceData(signedInUser);
      },
      (userWithoutToken) => {
        setAuthUser(userWithoutToken);
        setAccessToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, [loadWorkspaceData]);

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setAuthUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      await loadWorkspaceData(result.user);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'การเข้าสู่ระบบด้วย Google ถูกยกเลิกหรือถูกบล็อก กรุณาอนุญาตป๊อปอัปแล้วลองใหม่อีกครั้ง';
      setAuthNotice(msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await logout();
    setAuthUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
    setSharedItems([]);
    setWorkspaceConfig(null);
  };

  const handleAuthExpired = (notice: string) => {
    clearCachedToken();
    setAccessToken(null);
    setNeedsAuth(true);
    setAuthNotice(notice);
  };

  const allJarMessages = useMemo(
    () => [...userJarNotes, ...INITIAL_JAR_MESSAGES],
    [userJarNotes]
  );

  const pickNonRepeating = <T,>(
    items: T[],
    getKey: (item: T) => string | number,
    lastKey: string | number | null
  ): T => {
    if (items.length <= 1) return items[0];
    const pool = items.filter((item) => getKey(item) !== lastKey);
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const triggerRevealSequence = useCallback(
    (payload: ActivityRevealPayload, onFinish: () => void) => {
      if (pendingRevealRef.current) return;
      setIsRevealExiting(false);
      setLaunchingActivity(payload);
      let completed = false;
      const finish = () => {
        if (completed) return;
        completed = true;
        onFinish();
      };
      const enterTimerId = window.setTimeout(() => {
        finish();
        setIsRevealExiting(true);
        const exitTimerId = window.setTimeout(() => {
          pendingRevealRef.current = null;
          setLaunchingActivity(null);
          setIsRevealExiting(false);
        }, 320);
        if (pendingRevealRef.current) {
          pendingRevealRef.current.exitTimerId = exitTimerId;
        }
        activeTimersRef.current.push(exitTimerId);
      }, 840);
      pendingRevealRef.current = { enterTimerId, exitTimerId: null, finish };
      activeTimersRef.current.push(enterTimerId);
    },
    []
  );

  const handleSkipReveal = useCallback(() => {
    const pending = pendingRevealRef.current;
    if (!pending) return;
    window.clearTimeout(pending.enterTimerId);
    if (pending.exitTimerId !== null) {
      window.clearTimeout(pending.exitTimerId);
    }
    pendingRevealRef.current = null;
    setLaunchingActivity(null);
    setIsRevealExiting(false);
    pending.finish();
  }, []);

  const handleDrawJar = useCallback(() => {
    if (isJarShaking || pendingRevealRef.current) return;
    setIsJarShaking(true);
    playSoftChime(soundEnabled, 1.05);

    triggerRevealSequence({ type: 'jar' }, () => {
      const pool = [...userJarNotes, ...INITIAL_JAR_MESSAGES];
      const picked = pickNonRepeating(pool, (m) => m.id, lastJarIdRef.current);
      lastJarIdRef.current = picked.id;
      setIsJarShaking(false);
      setActiveDraw({ type: 'jar', item: picked });
      recordWellnessEvent('jar', `หยิบโหลกำลังใจ (${picked.category})`);
    });
  }, [isJarShaking, recordWellnessEvent, soundEnabled, triggerRevealSequence, userJarNotes]);

  const handleOpenLuckyColor = useCallback(
    (dayIndex?: DayOfWeekIndex) => {
      if (pendingRevealRef.current) return;
      const targetDay = dayIndex ?? (new Date().getDay() as DayOfWeekIndex);
      const dayMeta =
        LUCKY_COLORS_2569.find((d) => d.dayIndex === targetDay) ?? LUCKY_COLORS_2569[0];
      setLuckyColorInitialDay(targetDay);
      playSoftChime(soundEnabled, 1.18);

      triggerRevealSequence({ type: 'color', dayLabel: dayMeta.dayName }, () => {
        setIsLuckyColorOpen(true);
        recordWellnessEvent('color', `เช็คสีเสื้อมงคล ${dayMeta.dayName}`);
      });
    },
    [recordWellnessEvent, soundEnabled, triggerRevealSequence]
  );

  const handleDrawSeamSi = useCallback(() => {
    if (isSeamSiShaking || pendingRevealRef.current) return;
    setIsSeamSiShaking(true);
    playBambooShake(soundEnabled);

    triggerRevealSequence({ type: 'seamsi' }, () => {
      const picked = pickNonRepeating(SEAMSI_SLIPS, (s) => s.number, lastSeamSiRef.current);
      lastSeamSiRef.current = picked.number;
      setIsSeamSiShaking(false);
      playSoftChime(soundEnabled, 0.92);
      setActiveDraw({ type: 'seamsi', item: picked });
      recordWellnessEvent('seamsi', `เขย่าเซียมซีใบที่ ${picked.number} · ${picked.title}`);
    });
  }, [isSeamSiShaking, recordWellnessEvent, soundEnabled, triggerRevealSequence]);

  const handleOpenHoroscope = useCallback(() => {
    if (pendingRevealRef.current) return;
    const todayIndex = new Date().getDay() as DayOfWeekIndex;
    const activeDay = latestHoroscope?.dayIndex ?? todayIndex;
    const dayProfile =
      BIRTH_DAY_PROFILES.find((p) => p.dayIndex === activeDay) ?? BIRTH_DAY_PROFILES[0];
    playSoftChime(soundEnabled, 1.15);

    triggerRevealSequence({ type: 'horoscope' }, () => {
      setIsHoroscopeOpen(true);
      recordWellnessEvent('horoscope', `เปิดเช็คดวงในแต่ละวัน (${dayProfile.dayName})`);
    });
  }, [latestHoroscope, recordWellnessEvent, soundEnabled, triggerRevealSequence]);

  const handleCloseDraw = useCallback(() => setActiveDraw(null), []);
  const handleCloseLuckyColor = useCallback(() => setIsLuckyColorOpen(false), []);
  const handleCloseHoroscope = useCallback(() => setIsHoroscopeOpen(false), []);
  const handleCloseProject = useCallback(() => setSelectedProject(null), []);
  const handleCloseAdmin = useCallback(() => setIsAdminOpen(false), []);

  const handleDrawAgain = useCallback(
    (type: 'jar' | 'seamsi') => {
      if (type === 'jar') {
        const picked = pickNonRepeating(allJarMessages, (m) => m.id, lastJarIdRef.current);
        lastJarIdRef.current = picked.id;
        playSoftChime(soundEnabled, 1.05);
        setActiveDraw({ type: 'jar', item: picked });
        recordWellnessEvent('jar', `หยิบโหลกำลังใจ (${picked.category})`);
      } else {
        const picked = pickNonRepeating(SEAMSI_SLIPS, (s) => s.number, lastSeamSiRef.current);
        lastSeamSiRef.current = picked.number;
        playBambooShake(soundEnabled);
        setActiveDraw({ type: 'seamsi', item: picked });
        recordWellnessEvent('seamsi', `เขย่าเซียมซีใบที่ ${picked.number} · ${picked.title}`);
      }
    },
    [allJarMessages, recordWellnessEvent, soundEnabled]
  );

  const handleHoroscopeChecked = useCallback(
    (reading: DailyHoroscopeReading) => {
      playSoftChime(soundEnabled, 1.12);
      setLatestHoroscope(reading);
      recordWellnessEvent('horoscope', `เช็คดวงรายวัน ${reading.dayName}`);
    },
    [recordWellnessEvent, soundEnabled]
  );

  const handleAddJarMessage = (note: Omit<JarMessage, 'id'>) => {
    const newNote: JarMessage = {
      ...note,
      id: `admin-${Date.now()}`,
    };
    setUserJarNotes((prev) => [newNote, ...prev]);
  };

  const handleDeleteJarNote = (id: string) => {
    setUserJarNotes((prev) => prev.filter((item) => item.id !== id));
  };

  const handleRegisterParticipant = (reg: Omit<GiveGrowRegistration, 'id' | 'submittedAt'>) => {
    if (authUser && authUser.emailVerified) {
      void createRegistrationInDb(reg, authUser.uid).then((saved) => {
        setAdminRegistrations((prev) => [saved, ...prev]);
      });
      return;
    }
    const newRecord: GiveGrowRegistration = {
      ...reg,
      id: `reg-${Date.now()}`,
      submittedAt: new Date().toISOString(),
    };
    setAdminRegistrations((prev) => [newRecord, ...prev]);
  };

  const handleSubmitProjectIdea = (projectId: string, monthName: string, idea: string) => {
    if (authUser && authUser.emailVerified) {
      void createIdeaInDb(projectId, monthName, idea, authUser.uid).then((saved) => {
        setAdminIdeas((prev) => [saved, ...prev]);
      });
      return;
    }
    const newIdea: SubmittedIdeaRecord = {
      id: `idea-${Date.now()}`,
      projectId,
      monthName,
      idea,
      submittedAt: new Date().toISOString(),
    };
    setAdminIdeas((prev) => [newIdea, ...prev]);
  };

  const handleDeleteRegistration = (id: string) => {
    setAdminRegistrations((prev) => prev.filter((r) => r.id !== id));
    if (isAdminUser(authUser)) {
      void deleteRegistrationFromDb(id).catch(() => {
        // Ignore if record existed only in local state
      });
    }
  };

  const handleDeleteIdea = (id: string) => {
    setAdminIdeas((prev) => prev.filter((i) => i.id !== id));
    if (isAdminUser(authUser)) {
      void deleteIdeaFromDb(id).catch(() => {
        // Ignore if record existed only in local state
      });
    }
  };

  const handleDeleteWellnessStatDate = (dateKey: string) => {
    setWellnessDailyStats((prev) => prev.filter((row) => row.dateKey !== dateKey));
    if (isAdminUser(authUser)) {
      void deleteWellnessDailyStatFromDb(dateKey).catch(() => {
        // Ignore if record existed only in local state
      });
    }
  };

  const handleDeleteWellnessLog = (logId: string) => {
    setWellnessActivityLogs((prev) => prev.filter((item) => item.id !== logId));
    if (isAdminUser(authUser) && !logId.startsWith('local_')) {
      void deleteWellnessActivityLogFromDb(logId).catch(() => {
        // Ignore if record existed only in local state
      });
    }
  };

  const handleRefreshWellnessStats = async () => {
    await refreshWellnessStatsFromCloud(authUser);
  };

  const handleSyncPendingWellnessStats = async () => {
    if (!authUser) return;
    await syncPendingWellnessStats(authUser);
    await refreshWellnessStatsFromCloud(authUser);
  };

  const handleUpdateProject = (updated: GiveGrowProject) => {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (isAdminUser(authUser)) {
      void saveProjectOverride(updated);
    }
  };

  const handleCreateSharedItem = async (input: {
    title: string;
    description: string;
    category: SharedCategory;
    imageUrl?: string;
    driveFileId?: string;
    driveWebViewLink?: string;
    department?: string;
    extraNote?: string;
    source?: 'app' | 'google_sheet';
  }) => {
    if (!authUser) {
      throw new Error('กรุณาเข้าสู่ระบบด้วย Google ก่อนบันทึกข้อมูล');
    }
    const created = await createSharedItem(input, authUser);
    setSharedItems((prev) => [created, ...prev]);
    return created;
  };

  const handleDeleteSharedItem = async (itemId: string) => {
    await deleteSharedItemFromDb(itemId);
    setSharedItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  const handleSaveWorkspaceConfig = async (config: Omit<UserWorkspaceConfig, 'ownerUid'>) => {
    if (!authUser) return;
    const saved = await saveUserWorkspaceConfig(authUser.uid, config);
    setWorkspaceConfig(saved);
  };

  const handleRefreshSharedItems = async () => {
    if (!authUser) return;
    setIsLoadingItems(true);
    try {
      const items = await fetchSharedItems(50);
      setSharedItems(items);
    } finally {
      setIsLoadingItems(false);
    }
  };

  const handleCopyShareLink = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
    if (!shareUrl) return;
    let copied = false;
    try {
      await navigator.clipboard.writeText(shareUrl);
      copied = true;
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setShareCopied(true);
      const timer = window.setTimeout(() => setShareCopied(false), 2400);
      activeTimersRef.current.push(timer);
    }
  };

  const totalDraws = counts.jar + counts.color + counts.seamsi + counts.horoscope;
  const isOwnerAdmin = isAdminUser(authUser);
  const pendingWellnessSyncCount =
    Object.values(pendingWellnessSync.byDate).reduce(
      (sum, row) => sum + row.jar + row.color + row.seamsi + row.horoscope,
      0
    ) + pendingWellnessSync.logs.length;

  return (
    <div className="min-h-screen flex flex-col bg-[#FDFBF7] text-[#2A231E]">
      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="sticky top-0 z-40 bg-[#FDFBF7]/92 backdrop-blur-md border-b border-[#EFE6DA]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-[#2A231E] whitespace-nowrap shrink-0"
          >
            ส่งใจ · Give &amp; Grow
          </a>

          <nav aria-label="เมนูหลัก" className="hidden md:flex items-center gap-6 text-sm font-medium text-[#57493F]">
            <a href="#top" className="hover:text-[#9E340E] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              หน้าแรก
            </a>
            <a href="#activities" className="hover:text-[#9E340E] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              กิจกรรมประจำวัน
            </a>
            <a href="#give-and-grow" className="hover:text-[#9E340E] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Give &amp; Grow
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#9E340E] hover:bg-[#842909] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {shareCopied ? (
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{shareCopied ? 'คัดลอกลิงก์แล้ว' : 'แชร์เว็บไซต์'}</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 space-y-16 sm:space-y-20 pb-20">
        {/* Hero Section */}
        <section className="pt-10 sm:pt-14 px-4 sm:px-6 max-w-[1320px] mx-auto">
          <div className="rounded-[2rem] bg-gradient-to-br from-[#FFF5EA] via-[#FDFBF7] to-[#F3EEFF] border border-[#EFE3D5] p-6 sm:p-10 lg:p-12 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
            <div className="max-w-2xl">
              <p className="text-xs sm:text-sm font-semibold text-[#9E340E]">
                พื้นที่เล็กๆ สำหรับพักใจและแบ่งปันน้ำใจ
              </p>
              <h1
                className="mt-2 font-bold text-[#2A231E] tracking-tight leading-[1.25] [text-wrap:balance]"
                style={{ fontSize: 'clamp(1.85rem, 3.4vw, 3rem)' }}
              >
                เติมกำลังใจในวันธรรมดา และส่งต่อความใจดีไปด้วยกันตลอดทั้งปี
              </h1>
              <p className="mt-4 text-sm sm:text-base text-[#57493F] leading-relaxed max-w-xl">
                แวะหยิบข้อความจากโหลกำลังใจ เขย่าเซียมซีใจฟู เช็คสีเสื้อมงคลประจำวัน เช็คดวงในแต่ละวัน หรือร่วมโครงการแบ่งปันใน Give &amp; Grow
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="#activities"
                  className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#2A231E] hover:bg-[#40352E] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <span>เริ่มกิจกรรมเติมพลังใจ</span>
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                </a>

                <button
                  type="button"
                  onClick={() => setSoundEnabled((v) => !v)}
                  className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-white border border-[#E5D8C8] hover:bg-[#FAF4EC] text-[#4A3F37] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-[#0B5D42]" aria-hidden="true" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-[#8C7B6E]" aria-hidden="true" />
                  )}
                  <span>{soundEnabled ? 'เสียงประกอบ: เปิดอยู่' : 'เสียงประกอบ: ปิดอยู่'}</span>
                </button>
              </div>
            </div>

            {/* Public Wellness Counters */}
            <div className="grid grid-cols-3 lg:grid-cols-1 gap-4 lg:gap-5 lg:pl-8 lg:border-l lg:border-[#E8DACB] shrink-0">
              <div>
                <p className="text-xs text-[#7A685B]">เติมพลังใจรวม</p>
                <p className="mt-0.5 text-2xl sm:text-3xl font-bold text-[#2A231E] tabular-nums">
                  {totalDraws.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#7A685B]">เช็คดวงในแต่ละวัน</p>
                <p className="mt-0.5 text-2xl sm:text-3xl font-bold text-[#C94A38] tabular-nums">
                  {counts.horoscope.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#7A685B]">ข้อความในโหล</p>
                <p className="mt-0.5 text-2xl sm:text-3xl font-bold text-[#9E340E] tabular-nums">
                  {allJarMessages.length.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 1: The 4 Interactive Activity Cards */}
        <InteractiveTriad
          jarCount={counts.jar}
          colorCount={counts.color}
          seamsiCount={counts.seamsi}
          horoscopeCount={counts.horoscope}
          latestHoroscope={latestHoroscope}
          isJarShaking={isJarShaking}
          isSeamSiShaking={isSeamSiShaking}
          launchingType={launchingActivity?.type ?? null}
          onDrawJar={handleDrawJar}
          onOpenLuckyColor={handleOpenLuckyColor}
          onDrawSeamSi={handleDrawSeamSi}
          onOpenHoroscope={handleOpenHoroscope}
        />

        {/* Section 2: Give & Grow 12-Month Calendar */}
        <GiveGrowCalendar
          projects={projects}
          onSelectProject={(project) => setSelectedProject(project)}
        />
      </main>

      {/* Quiet Footer with Admin Console link */}
      <footer className="border-t border-[#EFE6DA] bg-[#FAF6EF] py-8 px-4 sm:px-6">
        <div className="max-w-[1320px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#7A685B]">
          <p className="font-semibold text-[#2A231E]">
            ส่งใจ · Give &amp; Grow — พื้นที่เติมพลังใจและแบ่งปันน้ำใจตลอดทั้งปี
          </p>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#activities" className="hover:text-[#2A231E] transition-colors">
              กิจกรรมประจำวัน
            </a>
            <a href="#give-and-grow" className="hover:text-[#2A231E] transition-colors">
              โครงการรายเดือน
            </a>
            <button
              type="button"
              onClick={() => setIsAdminOpen(true)}
              className="inline-flex items-center gap-1 text-[#7A685B] hover:text-[#9E340E] font-medium transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>สำหรับแอดมิน</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Grand Sparkle & Feature Icon Reveal Animation */}
      <ActivityRevealOverlay
        activity={launchingActivity}
        isExiting={isRevealExiting}
        onSkip={handleSkipReveal}
      />

      {/* Interactive Draw Result Modal (Jar & SeamSi) */}
      <DrawResultModal
        result={activeDraw}
        onClose={handleCloseDraw}
        onDrawAgain={handleDrawAgain}
      />

      {/* Feature 2: Daily Lucky Color 2569 Modal */}
      <LuckyColorModal
        isOpen={isLuckyColorOpen}
        initialDayIndex={luckyColorInitialDay}
        onClose={handleCloseLuckyColor}
      />

      {/* Feature 4: Daily Horoscope (Thairath-style) Modal */}
      <HoroscopeLuckyNumberModal
        isOpen={isHoroscopeOpen}
        initialDayIndex={new Date().getDay() as DayOfWeekIndex}
        latestReading={latestHoroscope}
        onClose={handleCloseHoroscope}
        onHoroscopeChecked={handleHoroscopeChecked}
      />

      {/* Give & Grow Project Detail Modal */}
      <ProjectModal
        project={selectedProject}
        onClose={handleCloseProject}
        onRegisterParticipant={handleRegisterParticipant}
        onSubmitIdea={handleSubmitProjectIdea}
      />

      {/* Admin-Only Console Modal (includes Daily Wellness Stats & Google Sheets Integration) */}
      <AdminModal
        isOpen={isAdminOpen}
        projects={projects}
        registrations={adminRegistrations}
        ideas={adminIdeas}
        userJarNotes={userJarNotes}
        isCheckingAuth={isCheckingAuth}
        needsAuth={needsAuth}
        authUser={authUser}
        accessToken={accessToken}
        isLoggingIn={isLoggingIn}
        authNotice={authNotice}
        isCloudAdmin={isOwnerAdmin}
        sharedItems={sharedItems}
        isLoadingItems={isLoadingItems}
        workspaceConfig={workspaceConfig}
        onGoogleSignIn={() => void handleGoogleSignIn()}
        onGoogleSignOut={() => void handleGoogleSignOut()}
        onAuthExpired={handleAuthExpired}
        onCreateSharedItem={handleCreateSharedItem}
        onDeleteSharedItem={handleDeleteSharedItem}
        onSaveWorkspaceConfig={handleSaveWorkspaceConfig}
        onRefreshSharedItems={handleRefreshSharedItems}
        onClose={handleCloseAdmin}
        onDeleteRegistration={handleDeleteRegistration}
        onUpdateProject={handleUpdateProject}
        onDeleteIdea={handleDeleteIdea}
        onDeleteJarNote={handleDeleteJarNote}
        onAddAdminJarNote={handleAddJarMessage}
        wellnessCounts={counts}
        wellnessDailyStats={wellnessDailyStats}
        wellnessActivityLogs={wellnessActivityLogs}
        pendingWellnessSyncCount={pendingWellnessSyncCount}
        isLoadingWellnessStats={isLoadingWellnessStats}
        onRefreshWellnessStats={handleRefreshWellnessStats}
        onSyncPendingWellnessStats={handleSyncPendingWellnessStats}
        onDeleteWellnessStatDate={handleDeleteWellnessStatDate}
        onDeleteWellnessLog={handleDeleteWellnessLog}
      />
    </div>
  );
}
