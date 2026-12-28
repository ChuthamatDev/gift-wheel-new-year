import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Crown,
  Gift,
  Images,
  Lock,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  ALL_COLORS,
  EVENT_INFO,
  getAvailableColors,
  getValidGiftGivers,
  PRIZE_SLICE_COLORS,
  SESSION_GATE_PASSED_KEY,
} from './constants/gameData';
import {
  ALL_CAREERS,
  getAvailableCareers,
} from './constants/careersData';
import {
  HOST_SONG_A_QUOTES,
  pickNextHostQuote,
} from './constants/hostQuotes';
import { PRIZE_UNLOCK_LABEL } from './constants/roastMessages';
import { TOUR_STORAGE_KEY } from './constants/tourSteps';
import { useSound } from './hooks/useSound';
import { useSyncedWheelState } from './hooks/useSyncedWheelState';
import { usePrizeUnlockTimer } from './hooks/usePrizeUnlockTimer';
import { useAdminAuth } from './hooks/useAdminAuth';
import {
  ApiLoadingOverlay,
  ConfettiOverlay,
  ConfirmModal,
  ConnectionErrorScreen,
  InitialLoadingScreen,
  OnboardingTour,
  ToastContainer,
} from './components/ui';
import { Footer, Header, RulesTicker } from './components/layout';
import {
  CareerDetailModal,
  CareerGalleryModal,
  CareerResultsPanel,
  ColorResultsPanel,
  ColorThemeModal,
  GiftExchangePanel,
  PrizeHistoryPanel,
  ResultModal,
  WheelCanvas,
} from './components/wheel';
import { AdminLoginPage, IdentityModal } from './components/auth';
import {
  HostPosterModal,
  HostShowcaseCard,
  HostWelcomeGate,
} from './components/host';

function pad2(num) {
  return String(num).padStart(2, '0');
}

function readInitialGatePassed() {
  try {
    return sessionStorage.getItem(SESSION_GATE_PASSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function App() {
  const [mode, setMode] = useState('color'); // 'color' | 'career' | 'gift' | 'prize'
  const [isGatePassed, setIsGatePassed] = useState(readInitialGatePassed);
  const [isSpinning, setIsSpinning] = useState(false);
  const [isIdentityModalOpen, setIsIdentityModalOpen] = useState(false);
  const [selectedGiftReceiver, setSelectedGiftReceiver] = useState(null);
  const [modalResult, setModalResult] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [previewTheme, setPreviewTheme] = useState(null);
  const [previewCareer, setPreviewCareer] = useState(null);
  const [isCareerGalleryOpen, setIsCareerGalleryOpen] = useState(false);
  const [authActionLoadingText, setAuthActionLoadingText] = useState('');
  const [toasts, setToasts] = useState([]);
  const [hostQuote, setHostQuote] = useState(HOST_SONG_A_QUOTES[0]);
  const [isHostPosterOpen, setIsHostPosterOpen] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);

  const confettiRef = useRef(null);
  const hostPosterRef = useRef(null);
  const hasAutoPromptedTourRef = useRef(false);
  const activeSpinGiftReceiverRef = useRef(null);

  const {
    soundEnabled,
    toggleSound,
    initAudio,
    playTickSound,
    playWinSound,
    playEliminateSound,
    playRevSound,
  } = useSound();

  const {
    isAdmin,
    adminToken,
    adminEmail,
    isAuthLoading,
    isAdminRoute,
    verifySavedSession,
    navigateHomeFromAdmin,
    signInAsAdmin,
    signOutAdmin,
  } = useAdminAuth();

  // Only bypass welcome gate if visitor already passed it OR is a genuinely verified Admin
  const isGateAllowed = isGatePassed || isAdmin;
  const shouldLoadWheelData = isGateAllowed && !isAdminRoute;

  const {
    participants,
    assignments,
    careerAssignments,
    giftDraws,
    prizeEliminated,
    prizeWinner,
    prizeUnlockAt,
    hostRevCount,
    syncStatus,
    isInitialLoading,
    initialLoadError,
    retryInitialLoad,
    apiLoadingText,
    isParticipantMutationLocked,
    myIdentity,
    setMyIdentity,
    addParticipant,
    removeParticipant,
    commitColorAssignment,
    commitCareerAssignment,
    resetCareers,
    commitGiftDraw,
    resetGiftDraws,
    resetPrize,
    eliminatePrizeParticipant,
    incrementHostRev,
    canPersonSpinColor,
    canPersonSpinCareer,
    canSpinPrize,
  } = useSyncedWheelState({ enabled: shouldLoadWheelData, adminToken });

  const { isUnlocked, isTimeReached, isTestUnlocked, remaining } =
    usePrizeUnlockTimer({ isAdmin, unlockAtIso: prizeUnlockAt });

  const showToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  // Active receiver queue for Gift Exchange mode (auto-selects first undrawn participant)
  const activeGiftReceiver = useMemo(() => {
    const undrawn = participants.filter((p) => !giftDraws[p]);
    if (undrawn.length === 0) return null;
    if (selectedGiftReceiver && undrawn.includes(selectedGiftReceiver)) {
      return selectedGiftReceiver;
    }
    return undrawn[0];
  }, [participants, giftDraws, selectedGiftReceiver]);

  const segments = useMemo(() => {
    if (mode === 'color') {
      const available = getAvailableColors(assignments);
      return available.map((c) => ({
        label: c.name,
        hex: c.hex,
        text: c.text,
        data: c,
      }));
    }

    if (mode === 'career') {
      const available = getAvailableCareers(careerAssignments);
      return available.map((c) => ({
        label: c.wheelLabel,
        hex: c.hex,
        text: c.text,
        weight: c.weight ?? 1,
        data: c,
      }));
    }

    if (mode === 'gift') {
      let giftOwners = [];
      if (isAdmin && activeGiftReceiver) {
        giftOwners = getValidGiftGivers(
          participants,
          giftDraws,
          activeGiftReceiver
        );
      } else {
        const usedGivers = new Set(
          Object.values(giftDraws)
            .map((d) => d?.from)
            .filter(Boolean)
        );
        giftOwners = participants.filter((p) => !usedGivers.has(p));
      }

      return giftOwners.map((owner) => {
        const assignedColor = assignments[owner];
        const origIdx = Math.max(0, participants.indexOf(owner));
        const fallbackColor =
          PRIZE_SLICE_COLORS[origIdx % PRIZE_SLICE_COLORS.length];
        return {
          label: owner,
          hex: assignedColor ? assignedColor.hex : fallbackColor.hex,
          text: assignedColor ? assignedColor.text : fallbackColor.text,
          data: owner,
        };
      });
    }

    const eliminatedNames = new Set(prizeEliminated.map((e) => e.name));
    const survivors = participants.filter((name) => !eliminatedNames.has(name));
    return survivors.map((name) => {
      const origIdx = Math.max(0, participants.indexOf(name));
      const colorStyle =
        PRIZE_SLICE_COLORS[origIdx % PRIZE_SLICE_COLORS.length];
      return {
        label: name,
        hex: colorStyle.hex,
        text: colorStyle.text,
        data: name,
      };
    });
  }, [
    mode,
    assignments,
    careerAssignments,
    participants,
    giftDraws,
    isAdmin,
    activeGiftReceiver,
    prizeEliminated,
  ]);

  const myAssignedColor = myIdentity ? assignments[myIdentity] : null;
  const myAssignedCareer = myIdentity ? careerAssignments[myIdentity] : null;
  const giftDrawnCount = Object.keys(giftDraws).length;

  const canSpin = useMemo(() => {
    if (isSpinning) return false;
    if (mode === 'color') {
      return segments.length > 0 && Boolean(myIdentity) && !myAssignedColor;
    }
    if (mode === 'career') {
      return segments.length > 0 && Boolean(myIdentity) && !myAssignedCareer;
    }
    if (mode === 'gift') {
      return isAdmin && Boolean(activeGiftReceiver) && segments.length > 0;
    }
    return isUnlocked && !prizeWinner && segments.length >= 2;
  }, [
    isSpinning,
    mode,
    segments.length,
    myIdentity,
    myAssignedColor,
    myAssignedCareer,
    isAdmin,
    activeGiftReceiver,
    isUnlocked,
    prizeWinner,
  ]);

  const spinButtonLabel = useMemo(() => {
    if (isSpinning) {
      if (mode === 'color') return 'กำลังหมุนวงล้อ...';
      if (mode === 'career') return 'กำลังสุ่มอาชีพแต่งกาย...';
      if (mode === 'gift') return 'กำลังหมุนจับสลากของขวัญ...';
      return 'กำลังหมุนคัดออก... ลุ้นระทึก!';
    }
    if (mode === 'color') {
      if (!myIdentity) return 'กรุณาเลือกชื่อของคุณก่อน';
      if (myAssignedColor) {
        return `${myIdentity} หมุนรับ${myAssignedColor.name}แล้ว`;
      }
      return `หมุนสุ่มสีให้ "${myIdentity}"`;
    }
    if (mode === 'career') {
      if (!myIdentity) return 'กรุณาเลือกชื่อของคุณก่อน';
      if (myAssignedCareer) {
        return `${myIdentity} ได้อาชีพ "${myAssignedCareer.wheelLabel}" แล้ว`;
      }
      return `หมุนสุ่มอาชีพให้ "${myIdentity}"`;
    }
    if (mode === 'gift') {
      if (giftDrawnCount >= participants.length && participants.length > 0) {
        return 'จับสลากของขวัญครบทุกคนแล้ว!';
      }
      if (!isAdmin) {
        return 'เฉพาะ Admin แพรว เท่านั้นที่หมุนได้';
      }
      if (!activeGiftReceiver || segments.length === 0) {
        return 'ไม่มีของขวัญให้หมุนแล้ว';
      }
      return `หมุนจับของขวัญให้ "${activeGiftReceiver}"`;
    }
    if (prizeWinner) {
      return `ผู้โชคดีรางวัลใหญ่พิเศษคือ "${prizeWinner.name}"`;
    }
    if (!isUnlocked) {
      return `เปิดหมุน ${PRIZE_UNLOCK_LABEL}`;
    }
    if (segments.length < 2) {
      return 'ต้องมีผู้ร่วมสนุกอย่างน้อย 2 คน';
    }
    if (segments.length === 2) {
      return 'หมุนรอบชิง! คัดออกคนสุดท้าย';
    }
    return `หมุนคัดออกคนที่ ${prizeEliminated.length + 1}`;
  }, [
    isSpinning,
    mode,
    myIdentity,
    myAssignedColor,
    myAssignedCareer,
    giftDrawnCount,
    participants.length,
    isAdmin,
    activeGiftReceiver,
    prizeWinner,
    isUnlocked,
    segments.length,
    prizeEliminated.length,
  ]);

  const handleSpinStart = useCallback(() => {
    if (mode === 'color') {
      if (!myIdentity) {
        setIsIdentityModalOpen(true);
        return false;
      }
      if (!canPersonSpinColor(myIdentity)) {
        showToast(`${myIdentity} หมุนรับสีไปแล้ว หรือไม่พบรายชื่อในระบบ`, 'error');
        return false;
      }
    } else if (mode === 'career') {
      if (!myIdentity) {
        setIsIdentityModalOpen(true);
        return false;
      }
      if (!canPersonSpinCareer(myIdentity)) {
        showToast(
          `${myIdentity} สุ่มอาชีพแต่งกายไปแล้ว หรือไม่พบรายชื่อในระบบ`,
          'error'
        );
        return false;
      }
    } else if (mode === 'gift') {
      if (!isAdmin) {
        showToast('เฉพาะ Admin แพรว เท่านั้นที่หมุนจับของขวัญได้', 'error');
        return false;
      }
      if (!activeGiftReceiver) {
        showToast('จับสลากของขวัญครบทุกคนแล้ว!', 'info');
        return false;
      }
      // Lock target receiver at spin start so mid-spin Realtime updates never shift target
      activeSpinGiftReceiverRef.current = activeGiftReceiver;
    } else {
      if (!isUnlocked) {
        showToast(`รางวัลใหญ่พิเศษเปิดหมุนวันที่ ${PRIZE_UNLOCK_LABEL}`, 'error');
        return false;
      }
      if (!canSpinPrize()) {
        showToast('การคัดออกรางวัลใหญ่พิเศษจบลงแล้ว', 'info');
        return false;
      }
    }
    initAudio();
    setIsSpinning(true);
    return true;
  }, [
    mode,
    myIdentity,
    canPersonSpinColor,
    canPersonSpinCareer,
    isAdmin,
    activeGiftReceiver,
    isUnlocked,
    canSpinPrize,
    showToast,
    initAudio,
  ]);

  const handleSpinComplete = useCallback(
    async (winningSegment) => {
      setIsSpinning(false);
      if (!winningSegment) return;

      if (mode === 'color') {
        const result = await commitColorAssignment(
          myIdentity,
          winningSegment.data
        );
        if (!result.ok) {
          showToast(
            result.reason === 'already_spun'
              ? `${myIdentity} มีผลสุ่มอยู่แล้ว`
              : result.reason === 'network_error'
                ? 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
                : 'ไม่พบรายชื่อของคุณในระบบ',
            'error'
          );
          return;
        }
        playWinSound();
        confettiRef.current?.launch();
        if (result.wasFallbackColor && winningSegment.data?.name) {
          showToast(
            `${winningSegment.data.name} เพิ่งถูกสุ่มไปพอดี ระบบจึงสุ่ม${result.assignedColor.name}ให้แทน`,
            'info'
          );
        }
        setModalResult({
          type: 'color',
          person: myIdentity,
          color: result.assignedColor,
        });
      } else if (mode === 'career') {
        const result = await commitCareerAssignment(
          myIdentity,
          winningSegment.data
        );
        if (!result.ok) {
          showToast(
            result.reason === 'already_spun'
              ? `${myIdentity} สุ่มอาชีพแต่งกายไปแล้ว`
              : result.reason === 'schema_outdated'
                ? 'กรุณารัน migration v1.1.0 (หรือ schema.sql ล่าสุด) ใน Supabase SQL Editor ก่อน'
                : result.reason === 'network_error'
                  ? 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
                  : 'ไม่พบรายชื่อของคุณในระบบ',
            'error'
          );
          return;
        }
        playWinSound();
        confettiRef.current?.launch();
        if (result.wasFallbackCareer && winningSegment.data?.wheelLabel) {
          showToast(
            `อาชีพ "${winningSegment.data.wheelLabel}" เพิ่งถูกสุ่มไปพอดี ระบบจึงสุ่ม "${result.assignedCareer.wheelLabel}" ให้แทน`,
            'info'
          );
        }
        setModalResult({
          type: 'career',
          person: myIdentity,
          career: result.assignedCareer,
        });
      } else if (mode === 'gift') {
        const receiver =
          activeSpinGiftReceiverRef.current || activeGiftReceiver;
        activeSpinGiftReceiverRef.current = null;
        const result = await commitGiftDraw(receiver, winningSegment.data);
        if (!result.ok) {
          showToast(
            result.reason === 'unauthorized'
              ? 'ไม่มีสิทธิ์ Admin (กรุณาเข้าสู่ระบบที่ /admin)'
              : result.reason === 'already_drawn'
                ? `${receiver} จับของขวัญไปแล้ว`
                : result.reason === 'network_error'
                  ? 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
                  : 'ไม่สามารถบันทึกผลจับของขวัญได้',
            'error'
          );
          return;
        }
        playWinSound();
        confettiRef.current?.launch();
        setModalResult({
          type: 'gift_draw',
          receiver: result.receiver || receiver,
          from: result.draw.from,
          color: result.draw.color || assignments[result.draw.from] || null,
        });
      } else {
        const result = await eliminatePrizeParticipant(winningSegment.data, {
          isTestUnlocked,
        });
        if (!result.ok) {
          showToast(
            result.reason === 'prize_locked'
              ? `ยังไม่ถึงเวลาเปิดหมุน ${PRIZE_UNLOCK_LABEL} (อ้างอิงเวลาเซิร์ฟเวอร์)`
              : result.reason === 'schema_outdated'
                ? 'กรุณารัน migration v1.0.3 (หรือ schema.sql ล่าสุด) ใน Supabase SQL Editor ก่อน'
                : result.reason === 'network_error'
                  ? 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
                  : 'รายชื่อนี้ถูกคัดออกไปแล้ว หรือเกมจบลงแล้ว',
            result.reason === 'prize_locked' || result.reason === 'schema_outdated'
              ? 'error'
              : 'info'
          );
          return;
        }
        playEliminateSound();
        setModalResult({
          type: 'eliminated',
          person: result.entry.name,
          round: result.entry.round,
          roastBadge: result.entry.roastBadge,
          roastTitle: result.entry.roastTitle,
          roastBody: result.entry.roastBody,
          survivorsLeft: result.survivorsLeft,
          pendingFinalWinner: result.finalWinner,
        });
      }
    },
    [
      mode,
      myIdentity,
      activeGiftReceiver,
      assignments,
      commitColorAssignment,
      commitCareerAssignment,
      commitGiftDraw,
      eliminatePrizeParticipant,
      isTestUnlocked,
      playWinSound,
      playEliminateSound,
      showToast,
    ]
  );

  const handleRevealWinner = useCallback(
    (winner) => {
      if (!winner) return;
      playWinSound();
      confettiRef.current?.launch();
      setModalResult({
        type: 'prize_winner',
        person: winner.name,
      });
    },
    [playWinSound]
  );

  const handleRevHost = useCallback(() => {
    initAudio();
    playRevSound();
    incrementHostRev();
    setHostQuote((prev) => pickNextHostQuote(prev));
  }, [initAudio, playRevSound, incrementHostRev]);

  const handleNextHostQuote = useCallback(() => {
    setHostQuote((prev) => pickNextHostQuote(prev));
  }, []);

  const handleOpenHostPoster = useCallback(() => {
    setIsHostPosterOpen(true);
    hostPosterRef.current?.playFromHook();
  }, []);

  const handlePassWelcomeGate = useCallback(() => {
    initAudio();
    playRevSound();
    try {
      sessionStorage.setItem(SESSION_GATE_PASSED_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    setIsGatePassed(true);
  }, [initAudio, playRevSound]);

  const handleWelcomeRejectSound = useCallback(() => {
    initAudio();
    playEliminateSound();
  }, [initAudio, playEliminateSound]);

  const handleSwitchMode = (nextMode) => {
    if (isSpinning) return;
    setMode(nextMode);
  };

  const handleStartTour = useCallback(() => {
    if (isSpinning) return;
    if (mode !== 'color') {
      setMode('color');
    }
    setIsTourOpen(true);
  }, [isSpinning, mode]);

  const handleCompleteTour = useCallback(() => {
    setIsTourOpen(false);
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Auto-launch guided tour once for first-time visitors after passing gate & choosing identity
  useEffect(() => {
    if (hasAutoPromptedTourRef.current) return;
    if (
      !shouldLoadWheelData ||
      isInitialLoading ||
      isAuthLoading ||
      !myIdentity ||
      isIdentityModalOpen ||
      Boolean(modalResult) ||
      isHostPosterOpen
    ) {
      return;
    }
    hasAutoPromptedTourRef.current = true;
    try {
      const done = localStorage.getItem(TOUR_STORAGE_KEY);
      if (!done) {
        const timer = setTimeout(() => {
          setMode('color');
          setIsTourOpen(true);
        }, 350);
        return () => clearTimeout(timer);
      }
    } catch {
      // Ignore
    }
  }, [
    shouldLoadWheelData,
    isInitialLoading,
    isAuthLoading,
    myIdentity,
    isIdentityModalOpen,
    modalResult,
    isHostPosterOpen,
  ]);

  const handleSelectIdentity = (name) => {
    setMyIdentity(name);
    setIsIdentityModalOpen(false);
    showToast(`เลือกตัวตนเป็น "${name}" ในแท็บนี้แล้ว`, 'info');
  };

  const handleAdminSignIn = useCallback(
    async (email, password) => {
      const res = await signInAsAdmin(email, password);
      if (res.ok) {
        try {
          sessionStorage.setItem(SESSION_GATE_PASSED_KEY, '1');
        } catch {
          // Ignore
        }
        setIsGatePassed(true);
        showToast('เข้าสู่ระบบสิทธิ์ Admin เรียบร้อยแล้ว', 'success');
      }
      return res;
    },
    [signInAsAdmin, showToast]
  );

  const handleAdminSignOut = useCallback(async () => {
    if (isSpinning) return;
    setAuthActionLoadingText('กำลังออกจากระบบ Admin...');
    try {
      // Keep visitor inside the party page smoothly instead of bouncing back to the Welcome Gate
      try {
        sessionStorage.setItem(SESSION_GATE_PASSED_KEY, '1');
      } catch {
        // Ignore
      }
      setIsGatePassed(true);
      await signOutAdmin();
      showToast('ออกจากระบบ Admin แล้ว', 'info');
    } finally {
      setAuthActionLoadingText('');
    }
  }, [isSpinning, signOutAdmin, showToast]);

  const handleRequestAddParticipant = (name, onAfterAdd) => {
    if (!isAdmin) {
      showToast('เฉพาะ Admin เท่านั้นที่สามารถเพิ่มรายชื่อได้', 'error');
      return;
    }
    if (isParticipantMutationLocked) {
      showToast(
        'ล็อกการเพิ่ม/ลบรายชื่อ เนื่องจากเริ่มจับของขวัญหรือคัดออกรางวัลใหญ่แล้ว',
        'error'
      );
      return;
    }
    setConfirmState({
      title: 'ยืนยันการเพิ่มรายชื่อ',
      message: `คุณต้องการเพิ่ม "${name}" เข้ารายชื่อผู้ร่วมสนุกใช่หรือไม่?`,
      confirmLabel: 'เพิ่มรายชื่อ',
      variant: 'primary',
      onConfirm: async () => {
        setConfirmState(null);
        const res = await addParticipant(name);
        if (res.ok) {
          onAfterAdd?.();
          showToast(`เพิ่ม "${res.name}" เข้ารายชื่อแล้ว`, 'success');
        } else if (res.reason === 'game_in_progress') {
          showToast(
            'ล็อกการเพิ่ม/ลบรายชื่อ กรุณารีเซ็ตโหมดจับของขวัญ/รางวัลใหญ่ก่อน',
            'error'
          );
        } else if (res.reason === 'duplicate') {
          showToast(`มีชื่อ "${name}" อยู่ในรายชื่อแล้ว`, 'error');
        } else if (res.reason === 'unauthorized') {
          showToast('ไม่มีสิทธิ์ Admin (กรุณาเข้าสู่ระบบที่ /admin)', 'error');
        } else if (res.reason === 'network_error') {
          showToast('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่', 'error');
        }
      },
    });
  };

  const handleRequestDeleteParticipant = (name) => {
    if (!isAdmin) {
      showToast('เฉพาะ Admin เท่านั้นที่สามารถลบรายชื่อได้', 'error');
      return;
    }
    if (isParticipantMutationLocked) {
      showToast(
        'ล็อกการเพิ่ม/ลบรายชื่อ เนื่องจากเริ่มจับของขวัญหรือคัดออกรางวัลใหญ่แล้ว',
        'error'
      );
      return;
    }
    if (participants.length <= 2) {
      showToast('ต้องมีรายชื่อผู้ร่วมสนุกอย่างน้อย 2 คน', 'error');
      return;
    }
    const hasAssigned = Boolean(assignments[name] || giftDraws[name]);
    setConfirmState({
      title: 'ยืนยันการลบรายชื่อ',
      message: hasAssigned
        ? `คุณต้องการลบ "${name}" ออกจากรายชื่อใช่หรือไม่? (สี ผลจับของขวัญ และผลคัดออกของ ${name} จะถูกล้างออกด้วย)`
        : `คุณต้องการลบ "${name}" ออกจากรายชื่อใช่หรือไม่?`,
      confirmLabel: 'ลบรายชื่อ',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmState(null);
        const res = await removeParticipant(name);
        if (res.ok) {
          showToast(`ลบ "${name}" ออกจากรายชื่อแล้ว`, 'info');
        } else if (res.reason === 'game_in_progress') {
          showToast(
            'ล็อกการเพิ่ม/ลบรายชื่อ กรุณารีเซ็ตโหมดจับของขวัญ/รางวัลใหญ่ก่อน',
            'error'
          );
        } else if (res.reason === 'unauthorized') {
          showToast('ไม่มีสิทธิ์ Admin (กรุณาเข้าสู่ระบบที่ /admin)', 'error');
        } else if (res.reason === 'min_participants') {
          showToast('ต้องมีรายชื่อผู้ร่วมสนุกอย่างน้อย 2 คน', 'error');
        } else if (res.reason === 'network_error') {
          showToast('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่', 'error');
        }
      },
    });
  };

  const handleRequestResetPrize = () => {
    if (!isAdmin) return;
    setConfirmState({
      title: 'รีเซ็ตผลรางวัลใหญ่พิเศษทั้งหมด?',
      message:
        'ทำเนียบผู้ตกรอบและผู้ชนะรางวัลใหญ่พิเศษจะถูกล้างออกเพื่อเริ่มใหม่ (รายชื่อ ผลสุ่มสี และผลจับของขวัญจะไม่ถูกลบ)',
      confirmLabel: 'รีเซ็ตผลรางวัลใหญ่',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmState(null);
        const res = await resetPrize();
        if (res.ok) {
          showToast('รีเซ็ตผลรางวัลใหญ่พิเศษเรียบร้อยแล้ว', 'info');
        } else if (res.reason === 'schema_outdated') {
          showToast(
            'กรุณารัน migration v1.0.3 (หรือ schema.sql ล่าสุด) ใน Supabase SQL Editor ก่อน',
            'error'
          );
        } else if (res.reason === 'unauthorized') {
          showToast('ไม่มีสิทธิ์ Admin (กรุณาเข้าสู่ระบบที่ /admin)', 'error');
        } else {
          showToast('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่', 'error');
        }
      },
    });
  };

  const handleRequestResetGiftDraws = () => {
    if (!isAdmin) return;
    setConfirmState({
      title: 'รีเซ็ตผลจับของขวัญทั้งหมด?',
      message:
        'ผลจับสลากแลกของขวัญของทุกคนจะถูกล้างออกเพื่อเริ่มหมุนใหม่ (ผลสุ่มสีและรางวัลใหญ่พิเศษจะไม่ถูกลบ)',
      confirmLabel: 'รีเซ็ตผลจับของขวัญ',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmState(null);
        const res = await resetGiftDraws();
        if (res.ok) {
          setSelectedGiftReceiver(null);
          showToast('รีเซ็ตผลจับของขวัญทั้งหมดเรียบร้อยแล้ว', 'info');
        } else if (res.reason === 'unauthorized') {
          showToast('ไม่มีสิทธิ์ Admin (กรุณาเข้าสู่ระบบที่ /admin)', 'error');
        } else {
          showToast('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่', 'error');
        }
      },
    });
  };

  const handleRequestResetCareers = () => {
    if (!isAdmin) return;
    setConfirmState({
      title: 'รีเซ็ตผลสุ่มอาชีพทั้งหมด?',
      message:
        'ผลสุ่มอาชีพแต่งกายของทุกคนจะถูกล้างออกเพื่อเริ่มหมุนใหม่ (ผลสุ่มสี จับของขวัญ และรางวัลใหญ่พิเศษจะไม่ถูกลบ)',
      confirmLabel: 'รีเซ็ตผลสุ่มอาชีพ',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmState(null);
        const res = await resetCareers();
        if (res.ok) {
          showToast('รีเซ็ตผลสุ่มอาชีพทั้งหมดเรียบร้อยแล้ว', 'info');
        } else if (res.reason === 'schema_outdated') {
          showToast(
            'กรุณารัน migration v1.1.0 (หรือ schema.sql ล่าสุด) ใน Supabase SQL Editor ก่อน',
            'error'
          );
        } else if (res.reason === 'unauthorized') {
          showToast('ไม่มีสิทธิ์ Admin (กรุณาเข้าสู่ระบบที่ /admin)', 'error');
        } else {
          showToast('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่', 'error');
        }
      },
    });
  };

  const tickerText = `งบของขวัญ 150 บาท/ท่าน • สุ่มอาชีพแต่งกายเข้างาน (${ALL_CAREERS.length} อาชีพสุดปั่น • กิจกรรมเสริม ไม่บังคับหมุน!) • จับสลากของขวัญ (Admin แพรว หมุนให้สดๆ) • รางวัลใหญ่พิเศษ เปิดหมุนคัดออก ${PRIZE_UNLOCK_LABEL} (ทุกคนหมุนได้ คนสุดท้ายรับรางวัล!) • การสุ่มสีหมุนได้ท่านละ 1 ครั้ง • ขอความร่วมมืองดอาหาร ขนม และเครื่องดื่ม • ต้องการเพิ่ม/ลบ/แก้ไขรายชื่อ ติดต่อ Admin แพรว • สถานที่จัดงาน: ${EVENT_INFO.venue}`;

  // Dedicated /admin route (isolated from main app & welcome gate — zero data leak!)
  if (isAdminRoute && !isAdmin) {
    if (isAuthLoading) {
      return <InitialLoadingScreen />;
    }
    return (
      <>
        <ToastContainer toasts={toasts} />
        <AdminLoginPage
          onSignIn={handleAdminSignIn}
          onGoHome={navigateHomeFromAdmin}
        />
      </>
    );
  }

  // Cheeky Host Welcome Gatekeeper (protects participant list from outsiders)
  if (!isGateAllowed) {
    if (isAuthLoading) {
      return <InitialLoadingScreen />;
    }
    return (
      <HostWelcomeGate
        onEnterParty={handlePassWelcomeGate}
        onRejectSound={handleWelcomeRejectSound}
      />
    );
  }

  if (isInitialLoading || isAuthLoading) {
    return <InitialLoadingScreen />;
  }

  if (initialLoadError) {
    return (
      <ConnectionErrorScreen
        onRetry={() => {
          verifySavedSession();
          retryInitialLoad();
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-zinc-900 flex flex-col">
      <ConfettiOverlay ref={confettiRef} />
      <ApiLoadingOverlay text={apiLoadingText || authActionLoadingText} />
      <ToastContainer toasts={toasts} />

      <div className="max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-4 flex-1 flex flex-col gap-3.5">
        <Header
          mode={mode}
          myIdentity={myIdentity}
          isSpinning={isSpinning}
          isUnlocked={isUnlocked}
          prizeWinner={prizeWinner}
          soundEnabled={soundEnabled}
          isAdmin={isAdmin}
          onAdminSignOut={handleAdminSignOut}
          onOpenIdentityModal={() => setIsIdentityModalOpen(true)}
          onSwitchMode={handleSwitchMode}
          onToggleSound={toggleSound}
          onStartTour={handleStartTour}
        />

        <RulesTicker text={tickerText} />

        {/* Main Content Grid */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
          {/* Left: Wheel */}
          <section
            data-tour="wheel"
            className="lg:col-span-7 bg-white rounded-2xl border border-[#E6E1D6] p-4 sm:p-5 flex flex-col items-center"
          >
            {/* Turn / Mode Status */}
            <div className="w-full flex flex-col items-center text-center mb-2">
              {mode === 'color' ? (
                <>
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6]">
                    <span className="font-display text-base sm:text-lg font-bold text-zinc-900">
                      {myIdentity
                        ? `ชื่อของคุณ: ${myIdentity}`
                        : 'ยังไม่ได้เลือกชื่อ'}
                    </span>
                    {myAssignedColor && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewTheme({
                            name: myIdentity,
                            color: myAssignedColor,
                            isMe: true,
                          })
                        }
                        title="กดเพื่อดูธีมสีของคุณ"
                        className="px-2 py-0.5 rounded-md text-xs font-bold border border-black/15 cursor-pointer hover:opacity-90 transition-opacity"
                        style={{
                          backgroundColor: myAssignedColor.hex,
                          color: myAssignedColor.text,
                        }}
                      >
                        ได้{myAssignedColor.name}แล้ว
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 mt-1">
                    เหลือสีในวงล้อ {segments.length} จาก {ALL_COLORS.length} สี
                  </p>
                </>
              ) : mode === 'career' ? (
                <>
                  <div className="inline-flex items-center flex-wrap justify-center gap-2 px-4 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6]">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold">
                      <Sparkles className="w-3 h-3" />
                      <span>ไม่บังคับหมุน</span>
                    </span>
                    <span className="font-display text-base sm:text-lg font-bold text-zinc-900">
                      {myIdentity
                        ? `ชื่อของคุณ: ${myIdentity}`
                        : 'ยังไม่ได้เลือกชื่อ'}
                    </span>
                    {myAssignedCareer && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewCareer({
                            name: myIdentity,
                            career: myAssignedCareer,
                            color: myAssignedColor,
                            isMe: true,
                          })
                        }
                        title="กดเพื่อดูรูปและไอเดียชุดแต่งกาย"
                        className="px-2.5 py-0.5 rounded-md text-xs font-bold border border-black/15 cursor-pointer hover:opacity-90 transition-opacity"
                        style={{
                          backgroundColor: myAssignedCareer.hex,
                          color: myAssignedCareer.text,
                        }}
                      >
                        {myAssignedCareer.wheelLabel}
                      </button>
                    )}
                  </div>
                  <div className="flex items-center justify-center flex-wrap gap-2 mt-1.5">
                    <p className="text-xs text-zinc-500">
                      เหลืออาชีพในวงล้อ {segments.length} จาก{' '}
                      {ALL_CAREERS.length} อาชีพ (1–{ALL_CAREERS.length} คนไม่ซ้ำ)
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsCareerGalleryOpen(true)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white hover:bg-zinc-900 hover:text-white border border-[#E6E1D6] hover:border-zinc-900 text-[11px] font-semibold text-zinc-700 transition-colors cursor-pointer"
                    >
                      <Images className="w-3 h-3" />
                      <span>ดูรายชื่อ {ALL_CAREERS.length} อาชีพ</span>
                    </button>
                  </div>
                </>
              ) : mode === 'gift' ? (
                giftDrawnCount >= participants.length &&
                participants.length > 0 ? (
                  <>
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200">
                      <Gift className="w-4 h-4 text-emerald-700" />
                      <span className="font-display text-base sm:text-lg font-bold text-emerald-950">
                        จับสลากแลกของขวัญครบทั้ง {participants.length} คนแล้ว!
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">
                      ตรวจสอบผลจับคู่ของขวัญได้ในตารางฝั่งขวา
                    </p>
                  </>
                ) : isAdmin ? (
                  <>
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-amber-50 border border-amber-300">
                      <ShieldCheck className="w-4 h-4 text-zinc-900" />
                      <span className="font-display text-base sm:text-lg font-bold text-zinc-900">
                        คิวรับของขวัญ: {activeGiftReceiver}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">
                      ของขวัญบนวงล้อ {segments.length} ชิ้น (ตัดของ{' '}
                      {activeGiftReceiver} ออกอัตโนมัติ)
                    </p>
                  </>
                ) : (
                  <>
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6]">
                      <Gift className="w-4 h-4 text-amber-700" />
                      <span className="font-display text-base sm:text-lg font-bold text-zinc-900">
                        วงล้อจับสลากของขวัญ (ดูผลสด)
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">
                      เฉพาะ Admin แพรว เป็นผู้หมุน • จับแล้ว {giftDrawnCount} จาก{' '}
                      {participants.length} คน
                    </p>
                  </>
                )
              ) : prizeWinner ? (
                <>
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-amber-100 border border-amber-300">
                    <Crown className="w-4 h-4 text-amber-800" />
                    <span className="font-display text-base sm:text-lg font-bold text-zinc-900">
                      ผู้โชคดีรางวัลใหญ่พิเศษ: {prizeWinner.name}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-1">
                    จบการคัดออกแล้ว • ล็อกผลถาวร
                  </p>
                </>
              ) : !isUnlocked ? (
                <div className="w-full max-w-md px-4 py-2.5 rounded-xl bg-zinc-900 text-white flex flex-col sm:flex-row items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
                    <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>เปิดหมุน {PRIZE_UNLOCK_LABEL}</span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-amber-300 text-xs font-bold tabular-nums shrink-0">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      อีก {remaining.days} วัน {pad2(remaining.hours)}:
                      {pad2(remaining.minutes)}:{pad2(remaining.seconds)}
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-amber-50 border border-amber-200">
                    <Trophy className="w-4 h-4 text-amber-700" />
                    <span className="font-display text-base sm:text-lg font-bold text-zinc-900">
                      คัดออกทีละคน • คนสุดท้ายรับรางวัลใหญ่พิเศษ
                    </span>
                    {isTestUnlocked && !isTimeReached && (
                      <span className="px-2 py-0.5 rounded bg-zinc-900 text-amber-300 text-[10px] font-bold">
                        โหมดทดสอบ
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 mt-1">
                    ทุกคนหมุนได้! วงล้อชี้ชื่อใคร = ตกรอบ • เหลือผู้รอดชีวิต{' '}
                    {segments.length} คน
                  </p>
                </>
              )}
            </div>

            <WheelCanvas
              key={mode}
              segments={segments}
              canSpin={canSpin}
              isSpinning={isSpinning}
              freezeVisual={
                isSpinning || Boolean(apiLoadingText) || Boolean(modalResult)
              }
              onSpinStart={handleSpinStart}
              onTick={playTickSound}
              onSpinComplete={handleSpinComplete}
              buttonLabel={spinButtonLabel}
            />
          </section>

          {/* Right: Results / Gift Exchange / Elimination Board + Host Showcase */}
          <aside className="lg:col-span-5 flex flex-col gap-4">
            {mode === 'color' ? (
              <>
                <ColorResultsPanel
                  participants={participants}
                  assignments={assignments}
                  careerAssignments={careerAssignments}
                  myIdentity={myIdentity}
                  isSpinning={isSpinning}
                  isAdmin={isAdmin}
                  isMutationLocked={isParticipantMutationLocked}
                  onRequestAdd={handleRequestAddParticipant}
                  onRequestDelete={handleRequestDeleteParticipant}
                  onPreviewTheme={setPreviewTheme}
                  onPreviewCareer={setPreviewCareer}
                  onToast={showToast}
                />
                <HostShowcaseCard
                  quote={hostQuote}
                  hostRevCount={hostRevCount}
                  onRevHost={handleRevHost}
                  onNextQuote={handleNextHostQuote}
                  onOpenPoster={handleOpenHostPoster}
                />
              </>
            ) : mode === 'career' ? (
              <>
                <CareerResultsPanel
                  participants={participants}
                  assignments={assignments}
                  careerAssignments={careerAssignments}
                  myIdentity={myIdentity}
                  isSpinning={isSpinning}
                  isAdmin={isAdmin}
                  onPreviewCareer={setPreviewCareer}
                  onOpenGallery={() => setIsCareerGalleryOpen(true)}
                  onRequestResetCareers={handleRequestResetCareers}
                />
                <HostShowcaseCard
                  quote={hostQuote}
                  hostRevCount={hostRevCount}
                  onRevHost={handleRevHost}
                  onNextQuote={handleNextHostQuote}
                  onOpenPoster={handleOpenHostPoster}
                />
              </>
            ) : mode === 'gift' ? (
              <>
                <GiftExchangePanel
                  participants={participants}
                  assignments={assignments}
                  giftDraws={giftDraws}
                  selectedReceiver={activeGiftReceiver}
                  isAdmin={isAdmin}
                  isSpinning={isSpinning}
                  onSelectReceiver={setSelectedGiftReceiver}
                  onRequestResetGiftDraws={handleRequestResetGiftDraws}
                />
                <HostShowcaseCard
                  quote={hostQuote}
                  hostRevCount={hostRevCount}
                  onRevHost={handleRevHost}
                  onNextQuote={handleNextHostQuote}
                  onOpenPoster={handleOpenHostPoster}
                />
              </>
            ) : (
              <>
                <PrizeHistoryPanel
                  participants={participants}
                  prizeEliminated={prizeEliminated}
                  prizeWinner={prizeWinner}
                  isUnlocked={isUnlocked}
                  isAdmin={isAdmin}
                  isSpinning={isSpinning}
                  hostQuote={hostQuote}
                  hostRevCount={hostRevCount}
                  onRevHost={handleRevHost}
                  onNextQuote={handleNextHostQuote}
                  onOpenPoster={handleOpenHostPoster}
                  onRequestResetPrize={handleRequestResetPrize}
                />
                {prizeEliminated.length > 0 && (
                  <HostShowcaseCard
                    quote={hostQuote}
                    hostRevCount={hostRevCount}
                    onRevHost={handleRevHost}
                    onNextQuote={handleNextHostQuote}
                    onOpenPoster={handleOpenHostPoster}
                  />
                )}
              </>
            )}
          </aside>
        </main>

        <Footer
          syncStatus={syncStatus}
          isAdmin={isAdmin}
          adminEmail={adminEmail}
          isSpinning={isSpinning}
          onAdminSignOut={handleAdminSignOut}
        />
      </div>

      {/* Modals */}
      <IdentityModal
        isOpen={!myIdentity || isIdentityModalOpen}
        participants={participants}
        assignments={assignments}
        careerAssignments={careerAssignments}
        currentIdentity={myIdentity}
        onSelectIdentity={handleSelectIdentity}
        onClose={myIdentity ? () => setIsIdentityModalOpen(false) : null}
      />

      <ResultModal
        result={modalResult}
        onClose={() => setModalResult(null)}
        onRevealWinner={handleRevealWinner}
      />

      <ConfirmModal
        confirmState={confirmState}
        onConfirm={() => confirmState?.onConfirm?.()}
        onCancel={() => setConfirmState(null)}
      />

      <ColorThemeModal
        personTheme={previewTheme}
        onClose={() => setPreviewTheme(null)}
      />

      <CareerDetailModal
        personCareer={previewCareer}
        onClose={() => setPreviewCareer(null)}
      />

      <CareerGalleryModal
        isOpen={isCareerGalleryOpen}
        isSubModalOpen={Boolean(previewCareer)}
        careerAssignments={careerAssignments}
        assignments={assignments}
        myIdentity={myIdentity}
        onSelectCareer={(item) => setPreviewCareer(item)}
        onClose={() => setIsCareerGalleryOpen(false)}
      />

      <OnboardingTour isOpen={isTourOpen} onComplete={handleCompleteTour} />

      <HostPosterModal
        ref={hostPosterRef}
        isOpen={isHostPosterOpen}
        onClose={() => setIsHostPosterOpen(false)}
        quote={hostQuote}
        hostRevCount={hostRevCount}
        onRevHost={handleRevHost}
        soundEnabled={soundEnabled}
      />
    </div>
  );
}

export default App;
