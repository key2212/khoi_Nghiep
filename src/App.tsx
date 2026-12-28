import React, { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Camera,
  Gift,
  MapPin,
  Settings2,
  Users,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  DAILY_EARN_LIMIT,
  ORG_UNITS,
  SEED_CHALLENGES,
  SEED_COLLECTION_POINTS,
  SEED_LEADERBOARD,
  SEED_MATERIALS,
  SEED_PARTNERS,
  SEED_VOUCHERS,
} from './data/seedData';
import {
  CollectionPoint,
  LeaderboardEntry,
  ManageSubTab,
  MaterialItem,
  NavTab,
  PointReport,
  PointTransaction,
  ScanRecord,
  UserProfile,
  VoucherItem,
  VoucherRedemption,
} from './types';
import { generateRedemptionCode, todayIsoDate } from './lib/imageUtils';
import { ScanView } from './components/ScanView';
import { MapView } from './components/MapView';
import { RewardView } from './components/RewardView';
import { CommunityView } from './components/CommunityView';
import { ManageView } from './components/ManageView';
import { QrCheckInModal } from './components/QrCheckInModal';
import { OfflineIndicator } from './components/PWAWidgets';

const ADMIN_EMAIL = 'danhobama1111@gmail.com';
const LOCAL_KEY = 'ecoscan_local_state_v1';

interface LocalSessionState {
  points: number;
  totalScans: number;
  totalVerified: number;
  dailyEarnCount: number;
  dailyEarnDate: string;
  scans: ScanRecord[];
  transactions: PointTransaction[];
  redemptions: VoucherRedemption[];
  reports: PointReport[];
}

function loadLocalState(): LocalSessionState {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (raw) {
      return JSON.parse(raw) as LocalSessionState;
    }
  } catch {
    // ignore corrupt storage
  }
  return {
    points: 120,
    totalScans: 0,
    totalVerified: 0,
    dailyEarnCount: 0,
    dailyEarnDate: todayIsoDate(),
    scans: [],
    transactions: [
      {
        id: 'welcome-tx',
        userId: 'guest',
        type: 'earn',
        points: 120,
        source: 'Điểm chào mừng dùng thử EcoScan (QNU)',
        createdAtMs: Date.now(),
      },
    ],
    redemptions: [],
    reports: [],
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('scan');
  const [manageSubTab, setManageSubTab] = useState<ManageSubTab>('account');
  const [mapFilterMaterialId, setMapFilterMaterialId] = useState<string>('all');

  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [localState, setLocalState] = useState<LocalSessionState>(() => loadLocalState());

  const [materials, setMaterials] = useState<MaterialItem[]>(SEED_MATERIALS);
  const [collectionPoints, setCollectionPoints] = useState<CollectionPoint[]>(SEED_COLLECTION_POINTS);
  const [partners] = useState(SEED_PARTNERS);
  const [vouchers, setVouchers] = useState<VoucherItem[]>(SEED_VOUCHERS);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(SEED_LEADERBOARD);
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [transactions, setTransactions] = useState<PointTransaction[]>([]);
  const [redemptions, setRedemptions] = useState<VoucherRedemption[]>([]);
  const [reports, setReports] = useState<PointReport[]>([]);

  // QR Check-In Modal
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkInMaterial, setCheckInMaterial] = useState<MaterialItem | null>(null);
  const [checkInPointId, setCheckInPointId] = useState<string | null>(null);
  const [activeScanForCheckIn, setActiveScanForCheckIn] = useState<string | null>(null);

  const [authBanner, setAuthBanner] = useState<string | null>(null);

  const isAdmin = Boolean(
    authUser && authUser.emailVerified && authUser.email === ADMIN_EMAIL
  );

  // Save guest local state
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(localState));
    } catch {
      // ignore quota errors
    }
  }, [localState]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load public catalog & leaderboard once on mount (if present in Firestore, merge with seed data)
  useEffect(() => {
    let active = true;
    async function loadPublicCatalogs() {
      try {
        const [ptsSnap, vSnap, lbSnap] = await Promise.all([
          getDocs(query(collection(db, 'collectionPoints'), limit(50))),
          getDocs(query(collection(db, 'vouchers'), limit(50))),
          getDocs(query(collection(db, 'leaderboard'), orderBy('points', 'desc'), limit(20))),
        ]);

        if (!active) return;

        if (!ptsSnap.empty) {
          const remotePts = ptsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CollectionPoint, 'id'>),
          }));
          const merged = [...SEED_COLLECTION_POINTS];
          remotePts.forEach((rp) => {
            if (!merged.some((m) => m.id === rp.id)) merged.push(rp);
          });
          setCollectionPoints(merged);
        }

        if (!vSnap.empty) {
          const remoteV = vSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<VoucherItem, 'id'>),
          }));
          const mergedV = [...SEED_VOUCHERS];
          remoteV.forEach((rv) => {
            if (!mergedV.some((m) => m.id === rv.id)) mergedV.push(rv);
          });
          setVouchers(mergedV);
        }

        if (!lbSnap.empty) {
          const remoteLb = lbSnap.docs.map((d) => d.data() as LeaderboardEntry);
          const mergedLb = [...SEED_LEADERBOARD];
          remoteLb.forEach((entry) => {
            const idx = mergedLb.findIndex((m) => m.userId === entry.userId);
            if (idx >= 0) mergedLb[idx] = entry;
            else mergedLb.push(entry);
          });
          setLeaderboard(mergedLb);
        }
      } catch {
        // Seed data remains displayed cleanly if Firestore catalogs are empty or unreachable
      }
    }
    void loadPublicCatalogs();
    return () => {
      active = false;
    };
  }, []);

  // Load or bootstrap authenticated user's profile & records
  useEffect(() => {
    if (!authReady) return;
    if (!authUser) {
      setUserProfile(null);
      setScans(localState.scans);
      setTransactions(localState.transactions);
      setRedemptions(localState.redemptions);
      setReports(localState.reports);
      return;
    }

    const uid = authUser.uid;
    let active = true;

    async function loadUserData() {
      try {
        const userRef = doc(db, 'users', uid);
        const snap = await getDoc(userRef);
        let profile: UserProfile;

        if (!snap.exists()) {
          const today = todayIsoDate();
          const newProfileData = {
            displayName: authUser?.displayName || 'Thành viên EcoScan',
            email: authUser?.email || '',
            orgUnit: ORG_UNITS[0],
            points: 60,
            totalScans: 0,
            totalVerified: 0,
            dailyEarnCount: 0,
            dailyEarnDate: today,
            photoShareConsent: false,
            role: 'user' as const,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newProfileData);

          await setDoc(doc(db, 'leaderboard', uid), {
            userId: uid,
            displayName: newProfileData.displayName,
            orgUnit: newProfileData.orgUnit,
            points: 60,
            totalVerified: 0,
            updatedAt: serverTimestamp(),
          });

          profile = {
            uid,
            displayName: newProfileData.displayName,
            email: newProfileData.email,
            orgUnit: newProfileData.orgUnit,
            points: 60,
            totalScans: 0,
            totalVerified: 0,
            dailyEarnCount: 0,
            dailyEarnDate: today,
            photoShareConsent: false,
            role: 'user',
          };
        } else {
          const d = snap.data();
          const today = todayIsoDate();
          profile = {
            uid,
            displayName: String(d.displayName || authUser?.displayName || 'Thành viên EcoScan'),
            email: String(d.email || authUser?.email || ''),
            orgUnit: String(d.orgUnit || ORG_UNITS[0]),
            points: Number(d.points ?? 0),
            totalScans: Number(d.totalScans ?? 0),
            totalVerified: Number(d.totalVerified ?? 0),
            dailyEarnCount: d.dailyEarnDate === today ? Number(d.dailyEarnCount ?? 0) : 0,
            dailyEarnDate: today,
            photoShareConsent: Boolean(d.photoShareConsent),
            role: (d.role === 'admin' || d.role === 'partner' ? d.role : 'user'),
          };
        }

        const [scansSnap, txSnap, redSnap, repSnap] = await Promise.all([
          getDocs(query(collection(db, 'scans'), where('userId', '==', uid), limit(40))),
          getDocs(query(collection(db, 'pointTransactions'), where('userId', '==', uid), limit(40))),
          getDocs(query(collection(db, 'voucherRedemptions'), where('userId', '==', uid), limit(40))),
          getDocs(
            isAdmin
              ? query(collection(db, 'pointReports'), limit(40))
              : query(collection(db, 'pointReports'), where('reporterUid', '==', uid), limit(20))
          ),
        ]);

        if (!active) return;

        setUserProfile(profile);

        setScans(
          scansSnap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                userId: String(data.userId),
                predictedMaterialId: String(data.predictedMaterialId),
                predictedName: String(data.predictedName),
                confirmedMaterialId: String(data.confirmedMaterialId),
                confirmedName: String(data.confirmedName),
                confidence: Number(data.confidence || 0),
                recyclable: Boolean(data.recyclable),
                imageHash: String(data.imageHash || ''),
                verifiedAtDropOff: Boolean(data.verifiedAtDropOff),
                dropOffPointId: data.dropOffPointId ? String(data.dropOffPointId) : undefined,
                pointsEarned: Number(data.pointsEarned || 0),
                createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs)
        );

        setTransactions(
          txSnap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                userId: String(data.userId),
                type: data.type === 'redeem' ? 'redeem' : 'earn',
                points: Number(data.points || 0),
                source: String(data.source || ''),
                refId: data.refId ? String(data.refId) : undefined,
                createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
              } as PointTransaction;
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs)
        );

        setRedemptions(
          redSnap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                userId: String(data.userId),
                userName: String(data.userName),
                voucherId: String(data.voucherId),
                voucherTitle: String(data.voucherTitle),
                partnerId: String(data.partnerId),
                partnerName: String(data.partnerName),
                pointsCost: Number(data.pointsCost || 0),
                redemptionCode: String(data.redemptionCode),
                status: data.status === 'used' ? 'used' : 'issued',
                createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
              } as VoucherRedemption;
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs)
        );

        setReports(
          repSnap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                pointId: String(data.pointId),
                pointName: String(data.pointName),
                reporterUid: String(data.reporterUid),
                reason: String(data.reason),
                status: data.status === 'resolved' ? 'resolved' : 'open',
                createdAtMs: data.createdAt?.toMillis?.() || Date.now(),
              } as PointReport;
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs)
        );
      } catch (err) {
        console.error('Error loading user EcoScan data:', err);
      }
    }

    void loadUserData();
    return () => {
      active = false;
    };
  }, [authReady, authUser, isAdmin]);

  // Sync guest views when localState updates while signed out
  useEffect(() => {
    if (!authUser) {
      setScans(localState.scans);
      setTransactions(localState.transactions);
      setRedemptions(localState.redemptions);
      setReports(localState.reports);
    }
  }, [authUser, localState]);

  const activePoints = authUser ? userProfile?.points ?? 0 : localState.points;
  const activeDailyEarn = authUser
    ? userProfile?.dailyEarnDate === todayIsoDate()
      ? userProfile.dailyEarnCount
      : 0
    : localState.dailyEarnDate === todayIsoDate()
      ? localState.dailyEarnCount
      : 0;
  const activeVerified = authUser ? userProfile?.totalVerified ?? 0 : localState.totalVerified;

  const seenHashes = useMemo(() => new Set(scans.map((s) => s.imageHash).filter(Boolean)), [scans]);

  const handleSignIn = async () => {
    setAuthBanner(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch {
      setAuthBanner('Không thể đăng nhập Google lúc này. Vui lòng thử lại.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleUpdateProfilePrefs = async (updates: {
    orgUnit?: string;
    photoShareConsent?: boolean;
  }) => {
    if (!authUser || !userProfile) return;
    const nextOrg = updates.orgUnit ?? userProfile.orgUnit;
    const nextConsent = updates.photoShareConsent ?? userProfile.photoShareConsent;
    try {
      await updateDoc(doc(db, 'users', authUser.uid), {
        orgUnit: nextOrg,
        photoShareConsent: nextConsent,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'leaderboard', authUser.uid), {
        orgUnit: nextOrg,
        updatedAt: serverTimestamp(),
      });
      setUserProfile({ ...userProfile, orgUnit: nextOrg, photoShareConsent: nextConsent });
      setLeaderboard((prev) =>
        prev.map((e) => (e.userId === authUser.uid ? { ...e, orgUnit: nextOrg } : e))
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${authUser.uid}`);
    }
  };

  const handleScanSaved = async (record: {
    predictedMaterialId: string;
    predictedName: string;
    confirmedMaterialId: string;
    confirmedName: string;
    confidence: number;
    recyclable: boolean;
    imageHash: string;
  }): Promise<string | null> => {
    if (authUser && userProfile) {
      try {
        const ref = await addDoc(collection(db, 'scans'), {
          userId: authUser.uid,
          predictedMaterialId: record.predictedMaterialId,
          predictedName: record.predictedName,
          confirmedMaterialId: record.confirmedMaterialId,
          confirmedName: record.confirmedName,
          confidence: record.confidence,
          recyclable: record.recyclable,
          imageHash: record.imageHash,
          verifiedAtDropOff: false,
          pointsEarned: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const newScan: ScanRecord = {
          id: ref.id,
          userId: authUser.uid,
          ...record,
          verifiedAtDropOff: false,
          pointsEarned: 0,
          createdAtMs: Date.now(),
        };
        setScans((prev) => [newScan, ...prev]);
        setActiveScanForCheckIn(ref.id);
        await updateDoc(doc(db, 'users', authUser.uid), {
          totalScans: userProfile.totalScans + 1,
          updatedAt: serverTimestamp(),
        });
        setUserProfile({ ...userProfile, totalScans: userProfile.totalScans + 1 });
        return ref.id;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'scans');
      }
    }

    const localId = `local-${Date.now()}`;
    const newScan: ScanRecord = {
      id: localId,
      userId: 'guest',
      ...record,
      verifiedAtDropOff: false,
      pointsEarned: 0,
      createdAtMs: Date.now(),
    };
    setActiveScanForCheckIn(localId);
    setLocalState((prev) => ({
      ...prev,
      totalScans: prev.totalScans + 1,
      scans: [newScan, ...prev.scans].slice(0, 30),
    }));
    return localId;
  };

  const handleCorrectLabel = async (scanId: string | null, material: MaterialItem) => {
    if (!scanId) return;
    if (authUser && !scanId.startsWith('local-')) {
      try {
        await updateDoc(doc(db, 'scans', scanId), {
          confirmedMaterialId: material.id,
          confirmedName: material.name,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `scans/${scanId}`);
      }
      setScans((prev) =>
        prev.map((s) =>
          s.id === scanId
            ? { ...s, confirmedMaterialId: material.id, confirmedName: material.name }
            : s
        )
      );
      return;
    }

    setLocalState((prev) => ({
      ...prev,
      scans: prev.scans.map((s) =>
        s.id === scanId
          ? { ...s, confirmedMaterialId: material.id, confirmedName: material.name }
          : s
      ),
    }));
  };

  const handleConfirmCheckIn = async (
    point: CollectionPoint,
    enteredCode: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (enteredCode !== point.qrCode.toUpperCase()) {
      return {
        ok: false,
        message: `Mã QR không khớp với trạm "${point.name}". Vui lòng kiểm tra lại mã dán tại điểm thu gom.`,
      };
    }

    if (activeDailyEarn >= DAILY_EARN_LIMIT) {
      return {
        ok: false,
        message: `Bạn đã đạt giới hạn ${DAILY_EARN_LIMIT} lượt cộng điểm trong ngày để chống gian lận. Hẹn gặp bạn vào ngày mai!`,
      };
    }

    const award = checkInMaterial?.pointsAward ?? 10;
    if (award <= 0) {
      return {
        ok: false,
        message: 'Vật phẩm này thuộc nhóm rác không tái chế nên không cộng điểm thưởng.',
      };
    }

    const today = todayIsoDate();
    const sourceText = `Xác nhận bỏ ${checkInMaterial?.name || 'rác tái chế'} tại ${point.name}`;

    if (authUser && userProfile) {
      try {
        const nextPoints = userProfile.points + award;
        const nextVerified = userProfile.totalVerified + 1;
        const nextDaily = activeDailyEarn + 1;

        await updateDoc(doc(db, 'users', authUser.uid), {
          points: nextPoints,
          totalVerified: nextVerified,
          dailyEarnCount: nextDaily,
          dailyEarnDate: today,
          updatedAt: serverTimestamp(),
        });

        await updateDoc(doc(db, 'leaderboard', authUser.uid), {
          points: nextPoints,
          totalVerified: nextVerified,
          updatedAt: serverTimestamp(),
        });

        const txRef = await addDoc(collection(db, 'pointTransactions'), {
          userId: authUser.uid,
          type: 'earn',
          points: award,
          source: sourceText.slice(0, 190),
          refId: point.id,
          createdAt: serverTimestamp(),
        });

        if (activeScanForCheckIn && !activeScanForCheckIn.startsWith('local-')) {
          await updateDoc(doc(db, 'scans', activeScanForCheckIn), {
            verifiedAtDropOff: true,
            dropOffPointId: point.id,
            pointsEarned: award,
            updatedAt: serverTimestamp(),
          });
          setScans((prev) =>
            prev.map((s) =>
              s.id === activeScanForCheckIn
                ? { ...s, verifiedAtDropOff: true, dropOffPointId: point.id, pointsEarned: award }
                : s
            )
          );
        }

        setUserProfile({
          ...userProfile,
          points: nextPoints,
          totalVerified: nextVerified,
          dailyEarnCount: nextDaily,
          dailyEarnDate: today,
        });

        setTransactions((prev) => [
          {
            id: txRef.id,
            userId: authUser.uid,
            type: 'earn',
            points: award,
            source: sourceText,
            refId: point.id,
            createdAtMs: Date.now(),
          },
          ...prev,
        ]);

        setLeaderboard((prev) => {
          const updated = [...prev];
          const idx = updated.findIndex((e) => e.userId === authUser.uid);
          const entry: LeaderboardEntry = {
            userId: authUser.uid,
            displayName: userProfile.displayName,
            orgUnit: userProfile.orgUnit,
            points: nextPoints,
            totalVerified: nextVerified,
          };
          if (idx >= 0) updated[idx] = entry;
          else updated.push(entry);
          return updated;
        });

        return {
          ok: true,
          message: `Đã xác nhận tại ${point.name}! Bạn vừa được cộng +${award} điểm xanh.`,
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'pointTransactions');
      }
    }

    // Guest local mode
    const tx: PointTransaction = {
      id: `tx-${Date.now()}`,
      userId: 'guest',
      type: 'earn',
      points: award,
      source: sourceText,
      refId: point.id,
      createdAtMs: Date.now(),
    };
    setLocalState((prev) => ({
      ...prev,
      points: prev.points + award,
      totalVerified: prev.totalVerified + 1,
      dailyEarnCount: prev.dailyEarnDate === today ? prev.dailyEarnCount + 1 : 1,
      dailyEarnDate: today,
      transactions: [tx, ...prev.transactions],
      scans: prev.scans.map((s) =>
        s.id === activeScanForCheckIn
          ? { ...s, verifiedAtDropOff: true, dropOffPointId: point.id, pointsEarned: award }
          : s
      ),
    }));

    return {
      ok: true,
      message: `Đã xác nhận tại ${point.name}! Bạn vừa nhận +${award} điểm xanh (chế độ dùng thử trên máy).`,
    };
  };

  const handleRedeemVoucher = async (
    voucher: VoucherItem
  ): Promise<{ ok: boolean; message: string; redemption?: VoucherRedemption }> => {
    if (activePoints < voucher.pointsCost) {
      return { ok: false, message: 'Bạn chưa đủ điểm xanh để đổi voucher này.' };
    }

    const code = generateRedemptionCode();

    if (authUser && userProfile) {
      try {
        const nextPoints = userProfile.points - voucher.pointsCost;

        await updateDoc(doc(db, 'users', authUser.uid), {
          points: nextPoints,
          updatedAt: serverTimestamp(),
        });

        await updateDoc(doc(db, 'leaderboard', authUser.uid), {
          points: nextPoints,
          updatedAt: serverTimestamp(),
        });

        const redRef = await addDoc(collection(db, 'voucherRedemptions'), {
          userId: authUser.uid,
          userName: userProfile.displayName,
          voucherId: voucher.id,
          voucherTitle: voucher.title,
          partnerId: voucher.partnerId,
          partnerName: voucher.partnerName,
          pointsCost: voucher.pointsCost,
          redemptionCode: code,
          status: 'issued',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const txRef = await addDoc(collection(db, 'pointTransactions'), {
          userId: authUser.uid,
          type: 'redeem',
          points: voucher.pointsCost,
          source: `Đổi voucher: ${voucher.title}`,
          refId: code,
          createdAt: serverTimestamp(),
        });

        const ticket: VoucherRedemption = {
          id: redRef.id,
          userId: authUser.uid,
          userName: userProfile.displayName,
          voucherId: voucher.id,
          voucherTitle: voucher.title,
          partnerId: voucher.partnerId,
          partnerName: voucher.partnerName,
          pointsCost: voucher.pointsCost,
          redemptionCode: code,
          status: 'issued',
          createdAtMs: Date.now(),
        };

        setUserProfile({ ...userProfile, points: nextPoints });
        setRedemptions((prev) => [ticket, ...prev]);
        setTransactions((prev) => [
          {
            id: txRef.id,
            userId: authUser.uid,
            type: 'redeem',
            points: voucher.pointsCost,
            source: `Đổi voucher: ${voucher.title}`,
            refId: code,
            createdAtMs: Date.now(),
          },
          ...prev,
        ]);
        setVouchers((prev) =>
          prev.map((v) => (v.id === voucher.id ? { ...v, quantity: Math.max(0, v.quantity - 1) } : v))
        );

        return {
          ok: true,
          message: `Đổi thành công! Mã voucher của bạn là ${code}.`,
          redemption: ticket,
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'voucherRedemptions');
      }
    }

    // Guest local redemption
    const ticket: VoucherRedemption = {
      id: `red-${Date.now()}`,
      userId: 'guest',
      userName: 'Khách dùng thử',
      voucherId: voucher.id,
      voucherTitle: voucher.title,
      partnerId: voucher.partnerId,
      partnerName: voucher.partnerName,
      pointsCost: voucher.pointsCost,
      redemptionCode: code,
      status: 'issued',
      createdAtMs: Date.now(),
    };
    const tx: PointTransaction = {
      id: `tx-${Date.now()}`,
      userId: 'guest',
      type: 'redeem',
      points: voucher.pointsCost,
      source: `Đổi voucher: ${voucher.title}`,
      refId: code,
      createdAtMs: Date.now(),
    };
    setLocalState((prev) => ({
      ...prev,
      points: prev.points - voucher.pointsCost,
      redemptions: [ticket, ...prev.redemptions],
      transactions: [tx, ...prev.transactions],
    }));
    setVouchers((prev) =>
      prev.map((v) => (v.id === voucher.id ? { ...v, quantity: Math.max(0, v.quantity - 1) } : v))
    );

    return {
      ok: true,
      message: `Đổi thành công (chế độ dùng thử)! Mã QR của bạn là ${code}.`,
      redemption: ticket,
    };
  };

  const handleSubmitPointReport = async (
    point: CollectionPoint,
    reason: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (authUser) {
      try {
        const ref = await addDoc(collection(db, 'pointReports'), {
          pointId: point.id,
          pointName: point.name,
          reporterUid: authUser.uid,
          reason: reason.slice(0, 290),
          status: 'open',
          createdAt: serverTimestamp(),
        });
        setReports((prev) => [
          {
            id: ref.id,
            pointId: point.id,
            pointName: point.name,
            reporterUid: authUser.uid,
            reason,
            status: 'open',
            createdAtMs: Date.now(),
          },
          ...prev,
        ]);
        return { ok: true, message: 'Cảm ơn bạn đã báo cáo. Quản trị viên sẽ kiểm tra sớm nhất!' };
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'pointReports');
      }
    }

    const rep: PointReport = {
      id: `rep-${Date.now()}`,
      pointId: point.id,
      pointName: point.name,
      reporterUid: 'guest',
      reason,
      status: 'open',
      createdAtMs: Date.now(),
    };
    setLocalState((prev) => ({ ...prev, reports: [rep, ...prev.reports] }));
    return { ok: true, message: 'Đã ghi nhận báo cáo trên máy (đăng nhập để gửi lên quản trị viên).' };
  };

  const handleVerifyVoucherCode = async (
    code: string
  ): Promise<{ ok: boolean; message: string }> => {
    const found = redemptions.find((r) => r.redemptionCode.toUpperCase() === code);
    if (!found) {
      return { ok: false, message: `Không tìm thấy mã "${code}" trong danh sách phát hành.` };
    }
    if (found.status === 'used') {
      return { ok: false, message: `Mã "${code}" đã được sử dụng trước đó.` };
    }

    if (authUser && isAdmin && !found.id.startsWith('red-')) {
      try {
        await updateDoc(doc(db, 'voucherRedemptions', found.id), {
          status: 'used',
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `voucherRedemptions/${found.id}`);
      }
    }

    setRedemptions((prev) =>
      prev.map((r) => (r.id === found.id ? { ...r, status: 'used' } : r))
    );
    if (!authUser) {
      setLocalState((prev) => ({
        ...prev,
        redemptions: prev.redemptions.map((r) =>
          r.id === found.id ? { ...r, status: 'used' } : r
        ),
      }));
    }

    return {
      ok: true,
      message: `Xác thực thành công mã ${code} (${found.voucherTitle}). Đã ghi nhận hoa hồng đối tác 5.000đ.`,
    };
  };

  const handleAddCollectionPoint = async (
    pt: Omit<CollectionPoint, 'id' | 'status'>
  ): Promise<{ ok: boolean; message: string }> => {
    if (isAdmin) {
      try {
        const ref = await addDoc(collection(db, 'collectionPoints'), {
          ...pt,
          status: 'active',
          updatedAt: serverTimestamp(),
        });
        setCollectionPoints((prev) => [...prev, { ...pt, id: ref.id, status: 'active' }]);
        return { ok: true, message: 'Đã lưu điểm thu gom lên Firestore!' };
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'collectionPoints');
      }
    }

    const newPt: CollectionPoint = {
      ...pt,
      id: `pt-local-${Date.now()}`,
      status: 'active',
    };
    setCollectionPoints((prev) => [...prev, newPt]);
    return { ok: true, message: 'Đã thêm điểm thu gom vào phiên xem trước.' };
  };

  const handleAddVoucher = async (
    v: Omit<VoucherItem, 'id' | 'status'>
  ): Promise<{ ok: boolean; message: string }> => {
    if (isAdmin) {
      try {
        const ref = await addDoc(collection(db, 'vouchers'), {
          ...v,
          status: 'active',
          updatedAt: serverTimestamp(),
        });
        setVouchers((prev) => [{ ...v, id: ref.id, status: 'active' }, ...prev]);
        return { ok: true, message: 'Đã phát hành voucher mới lên Firestore!' };
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'vouchers');
      }
    }

    const newV: VoucherItem = {
      ...v,
      id: `v-local-${Date.now()}`,
      status: 'active',
    };
    setVouchers((prev) => [newV, ...prev]);
    return { ok: true, message: 'Đã thêm voucher mới vào phiên xem trước.' };
  };

  const handleResolveReport = async (reportId: string) => {
    if (isAdmin && !reportId.startsWith('rep-')) {
      try {
        await updateDoc(doc(db, 'pointReports', reportId), { status: 'resolved' });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `pointReports/${reportId}`);
      }
    }
    setReports((prev) =>
      prev.map((r) => (r.id === reportId ? { ...r, status: 'resolved' } : r))
    );
  };

  const navItems: { id: NavTab; label: string; mobileLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'scan', label: 'Quét rác', mobileLabel: 'Quét', icon: Camera },
    { id: 'map', label: 'Bản đồ', mobileLabel: 'Bản đồ', icon: MapPin },
    { id: 'reward', label: 'Đổi quà', mobileLabel: 'Đổi quà', icon: Gift },
    { id: 'community', label: 'Cộng đồng', mobileLabel: 'Cộng đồng', icon: Users },
    { id: 'manage', label: 'Quản lý', mobileLabel: 'Quản lý', icon: Settings2 },
  ];

  return (
    <div className="min-h-screen bg-[#F7F9F6] text-[#18221D] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-14 md:h-16 bg-[#F7F9F6]/90 backdrop-blur-md border-b border-[#DDE4DA]">
        <div className="max-w-7xl h-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('scan')}
            className="text-xl font-extrabold tracking-tight text-[#133C2D] whitespace-nowrap shrink-0"
          >
            EcoScan
          </button>

          {/* Zone 2: 5 crisp single-line nav links (desktop) */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#55635B]">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? 'text-[#133C2D] font-semibold border-[#2E8B57]'
                      : 'border-transparent hover:text-[#133C2D]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <button
            type="button"
            onClick={() => {
              if (authUser) {
                setActiveTab('reward');
              } else {
                void handleSignIn();
              }
            }}
            className="px-4 py-2 rounded-xl bg-[#133C2D] text-white text-xs font-semibold hover:bg-[#1B4E3B] transition-colors whitespace-nowrap shrink-0 font-mono tabular-nums"
          >
            {authUser ? `${activePoints} điểm` : 'Đăng nhập'}
          </button>
        </div>
      </header>

      {authBanner && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-800">
            {authBanner}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-24 md:pb-14">
        {activeTab === 'scan' && (
          <ScanView
            materials={materials}
            collectionPoints={collectionPoints}
            recentScans={scans}
            seenHashes={seenHashes}
            onScanSaved={handleScanSaved}
            onCorrectLabel={handleCorrectLabel}
            onOpenCheckIn={(mat, pointId) => {
              setCheckInMaterial(mat);
              setCheckInPointId(pointId || null);
              setCheckInOpen(true);
            }}
            onJumpToMap={(materialId) => {
              setMapFilterMaterialId(materialId);
              setActiveTab('map');
            }}
          />
        )}

        {activeTab === 'map' && (
          <MapView
            points={collectionPoints}
            materials={materials}
            initialFilterMaterialId={mapFilterMaterialId}
            onOpenCheckIn={(pt) => {
              setCheckInMaterial(materials[0]);
              setCheckInPointId(pt.id);
              setCheckInOpen(true);
            }}
            onSubmitReport={handleSubmitPointReport}
          />
        )}

        {activeTab === 'reward' && (
          <RewardView
            points={activePoints}
            dailyEarnCount={activeDailyEarn}
            dailyLimit={DAILY_EARN_LIMIT}
            totalVerified={activeVerified}
            vouchers={vouchers}
            redemptions={redemptions}
            transactions={transactions}
            onRedeemVoucher={handleRedeemVoucher}
          />
        )}

        {activeTab === 'community' && (
          <CommunityView
            leaderboard={leaderboard}
            challenges={SEED_CHALLENGES}
            currentUserId={authUser?.uid}
          />
        )}

        {activeTab === 'manage' && (
          <ManageView
            subTab={manageSubTab}
            onChangeSubTab={setManageSubTab}
            userProfile={userProfile}
            isAdmin={isAdmin}
            isSignedIn={Boolean(authUser)}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onUpdateProfilePrefs={handleUpdateProfilePrefs}
            scans={scans}
            partners={partners}
            points={collectionPoints}
            materials={materials}
            vouchers={vouchers}
            redemptions={redemptions}
            reports={reports}
            onVerifyVoucherCode={handleVerifyVoucherCode}
            onAddCollectionPoint={handleAddCollectionPoint}
            onAddVoucher={handleAddVoucher}
            onResolveReport={handleResolveReport}
          />
        )}
      </main>

      {/* Clean quiet footer (desktop) */}
      <footer className="hidden md:block border-t border-[#DDE4DA] bg-white">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#55635B]">
          <span>EcoScan – Shazam cho rác tái chế · Khoa CNTT, Trường Đại học Quy Nhơn</span>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => { setActiveTab('manage'); setManageSubTab('partner'); }} className="hover:text-[#133C2D]">
              Cổng đối tác
            </button>
            <button type="button" onClick={() => { setActiveTab('community'); }} className="hover:text-[#133C2D]">
              Bảng xếp hạng
            </button>
            <button type="button" onClick={() => { setActiveTab('manage'); setManageSubTab('account'); }} className="hover:text-[#133C2D]">
              Quyền riêng tư & PWA
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar (60px height + 56px header = 116px < 15% of 844px!) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-white/95 backdrop-blur-md border-t border-[#DDE4DA] grid grid-cols-5 items-center pb-[env(safe-area-inset-bottom)]">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                active ? 'text-[#133C2D]' : 'text-[#55635B]'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'text-[#2E8B57]' : 'text-[#55635B]'}`} />
              <span className="truncate">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Drop-off Point QR Verification Modal */}
      <QrCheckInModal
        open={checkInOpen}
        onClose={() => setCheckInOpen(false)}
        points={collectionPoints}
        initialPointId={checkInPointId}
        material={checkInMaterial}
        dailyEarnCount={activeDailyEarn}
        dailyLimit={DAILY_EARN_LIMIT}
        onConfirmCheckIn={handleConfirmCheckIn}
      />

      <OfflineIndicator />
    </div>
  );
}
