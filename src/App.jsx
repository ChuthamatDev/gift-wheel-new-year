import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Palette,
  Trophy,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ALL_COLORS,
  PARTICIPANTS,
  PRIZE_SLICE_COLORS,
} from './constants/gameData';
import { useSound } from './hooks/useSound';
import { useSyncedWheelState } from './hooks/useSyncedWheelState';
import { ConfettiOverlay } from './components/ConfettiOverlay';
import { WheelCanvas } from './components/WheelCanvas';
import { ColorResultsPanel } from './components/ColorResultsPanel';
import { PrizeHistoryPanel } from './components/PrizeHistoryPanel';
import { IdentityModal } from './components/IdentityModal';
import { ResultModal } from './components/ResultModal';

export function App() {
  const [mode, setMode] = useState('color'); // 'color' | 'prize'
  const [isSpinning, setIsSpinning] = useState(false);
  const [isIdentityModalOpen, setIsIdentityModalOpen] = useState(false);
  const [modalResult, setModalResult] = useState(null);
  const [toasts, setToasts] = useState([]);

  const confettiRef = useRef(null);
  const { soundEnabled, toggleSound, initAudio, playTickSound, playWinSound } =
    useSound();

  const {
    assignments,
    prizeHistory,
    removeWinnerOnNext,
    myIdentity,
    setMyIdentity,
    commitColorAssignment,
    addPrizeWinner,
    toggleRemoveWinner,
    canPersonSpinColor,
  } = useSyncedWheelState();

  const showToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const segments = useMemo(() => {
    if (mode === 'color') {
      const usedIds = new Set(Object.values(assignments).map((c) => c.id));
      return ALL_COLORS.filter((c) => !usedIds.has(c.id)).map((c) => ({
        label: c.name,
        hex: c.hex,
        text: c.text,
        data: c,
      }));
    }

    let pool = [...PARTICIPANTS];
    if (removeWinnerOnNext) {
      const wonNames = new Set(prizeHistory.map((h) => h.name));
      pool = pool.filter((name) => !wonNames.has(name));
    }
    return pool.map((name) => {
      const origIdx = PARTICIPANTS.indexOf(name);
      const colorStyle =
        PRIZE_SLICE_COLORS[origIdx % PRIZE_SLICE_COLORS.length];
      return {
        label: name,
        hex: colorStyle.hex,
        text: colorStyle.text,
        data: name,
      };
    });
  }, [mode, assignments, removeWinnerOnNext, prizeHistory]);

  const myAssignedColor = myIdentity ? assignments[myIdentity] : null;
  const canSpin = useMemo(() => {
    if (isSpinning || segments.length === 0) return false;
    if (mode === 'color') {
      return Boolean(myIdentity) && !myAssignedColor;
    }
    return true;
  }, [isSpinning, segments.length, mode, myIdentity, myAssignedColor]);

  const spinButtonLabel = useMemo(() => {
    if (isSpinning) return 'กำลังหมุนวงล้อ...';
    if (mode === 'color') {
      if (!myIdentity) return 'กรุณาเลือกชื่อของคุณก่อน';
      if (myAssignedColor) return `${myIdentity} หมุนรับ${myAssignedColor.name}แล้ว`;
      if (segments.length === 0) return 'สุ่มครบทั้ง 9 คนแล้ว';
      return `หมุนสุ่มสีให้ "${myIdentity}"`;
    }
    if (segments.length === 0) return 'สุ่มครบทุกคนแล้ว';
    return 'หมุนสุ่มรางวัลใหญ่ 450฿';
  }, [isSpinning, mode, myIdentity, myAssignedColor, segments.length]);

  const spinDisabledReason = useMemo(() => {
    if (mode === 'color' && myIdentity && myAssignedColor) {
      return 'คุณได้หมุนวงล้อไปแล้ว ระบบล็อกผลถาวร (ไม่สามารถหมุนซ้ำได้)';
    }
    return null;
  }, [mode, myIdentity, myAssignedColor]);

  const handleSpinStart = useCallback(() => {
    if (mode === 'color') {
      if (!myIdentity) {
        setIsIdentityModalOpen(true);
        return false;
      }
      if (!canPersonSpinColor(myIdentity)) {
        showToast(`${myIdentity} หมุนรับสีไปแล้ว ไม่สามารถหมุนซ้ำได้`, 'error');
        return false;
      }
    }
    initAudio();
    setIsSpinning(true);
    return true;
  }, [mode, myIdentity, canPersonSpinColor, showToast, initAudio]);

  const handleSpinComplete = useCallback(
    (winningSegment) => {
      setIsSpinning(false);
      if (!winningSegment) return;

      if (mode === 'color') {
        const result = commitColorAssignment(myIdentity, winningSegment.data);
        if (!result.ok) {
          showToast(
            result.reason === 'already_spun'
              ? `${myIdentity} มีผลสุ่มอยู่แล้ว`
              : 'ไม่มีสีเหลือในวงล้อแล้ว',
            'error'
          );
          return;
        }
        playWinSound();
        confettiRef.current?.launch();
        setModalResult({
          type: 'color',
          person: myIdentity,
          color: result.assignedColor,
        });
      } else {
        const entry = addPrizeWinner(winningSegment.data);
        playWinSound();
        confettiRef.current?.launch();
        setModalResult({
          type: 'prize',
          person: entry.name,
          round: entry.round,
        });
      }
    },
    [mode, myIdentity, commitColorAssignment, addPrizeWinner, playWinSound, showToast]
  );

  const handleSwitchMode = (nextMode) => {
    if (isSpinning) return;
    setMode(nextMode);
  };

  const handleSelectIdentity = (name) => {
    setMyIdentity(name);
    setIsIdentityModalOpen(false);
    showToast(`เลือกตัวตนเป็น "${name}" ในแท็บนี้แล้ว`, 'info');
  };

  const assignedCount = Object.keys(assignments).length;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-zinc-900">
      <ConfettiOverlay ref={confettiRef} />

      {/* Toast Container */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-xl border text-sm font-medium ${
              t.type === 'success'
                ? 'bg-emerald-900 text-white border-emerald-950'
                : t.type === 'error'
                  ? 'bg-red-700 text-white border-red-900'
                  : 'bg-zinc-900 text-white border-zinc-950'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>

      {/* Main Layout */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 flex flex-col gap-5">
        {/* Header */}
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E6E1D6]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-700 mb-1">
              ปาร์ตี้จับสลากของขวัญปีใหม่
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900">
              วงล้อสุ่มสี &amp; รางวัลใหญ่
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Identity Pill */}
            <button
              type="button"
              disabled={isSpinning}
              onClick={() => setIsIdentityModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-white border border-[#E6E1D6] hover:border-zinc-900 text-sm font-medium text-zinc-900 flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <User className="w-4 h-4 text-zinc-600" />
              <span>
                ตัวตน:{' '}
                <strong className="font-display">
                  {myIdentity || 'ยังไม่เลือก'}
                </strong>
              </span>
              <span className="text-xs text-zinc-500 underline ml-1">
                เปลี่ยน
              </span>
            </button>

            {/* Mode Switcher */}
            <div className="bg-white border border-[#E6E1D6] p-1 rounded-xl flex items-center gap-1">
              <button
                type="button"
                disabled={isSpinning}
                onClick={() => handleSwitchMode('color')}
                className={`px-3.5 py-2 rounded-lg font-display font-semibold text-sm flex items-center gap-1.5 transition-colors cursor-pointer ${
                  mode === 'color'
                    ? 'bg-zinc-900 text-white'
                    : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
                }`}
              >
                <Palette className="w-4 h-4" />
                <span>สุ่มสี (9 คน)</span>
              </button>
              <button
                type="button"
                disabled={isSpinning}
                onClick={() => handleSwitchMode('prize')}
                className={`px-3.5 py-2 rounded-lg font-display font-semibold text-sm flex items-center gap-1.5 transition-colors cursor-pointer ${
                  mode === 'prize'
                    ? 'bg-zinc-900 text-white'
                    : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
                }`}
              >
                <Trophy className="w-4 h-4" />
                <span>รางวัลใหญ่ (450฿)</span>
              </button>
            </div>

            {/* Sound Toggle */}
            <button
              type="button"
              onClick={toggleSound}
              title="เปิด/ปิดเสียงเอฟเฟกต์"
              className="p-2.5 rounded-xl bg-white border border-[#E6E1D6] hover:border-zinc-900 text-zinc-700 flex items-center gap-1.5 text-sm font-medium transition-colors cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-zinc-900" />
              ) : (
                <VolumeX className="w-4 h-4 text-zinc-400" />
              )}
              <span className="hidden sm:inline">
                {soundEnabled ? 'เปิดเสียง' : 'ปิดเสียง'}
              </span>
            </button>
          </div>
        </header>

        {/* Rules Banner */}
        <section className="rounded-xl bg-white border border-[#E6E1D6] px-4 py-3 sm:px-5">
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 text-center text-sm text-zinc-700">
            <span className="inline-flex items-center gap-1.5 bg-red-50 border border-red-200 text-red-700 px-2.5 py-0.5 rounded-md text-xs font-semibold shrink-0">
              <Ban className="w-3.5 h-3.5" />
              กติกาสำคัญ
            </span>
            <p>
              <strong className="text-zinc-900">
                ห้ามใช้/ห้ามห่อของกิน ขนม น้ำ เครื่องดื่ม
              </strong>{' '}
              นอกนั้นได้หมด • งบของขวัญ{' '}
              <strong className="text-zinc-900">150 บาท/คน</strong> •
              กองกลางรางวัลใหญ่{' '}
              <strong className="text-zinc-900">50 บาท/คน (รวม 450 บาท)</strong>
            </p>
          </div>
        </section>

        {/* Main Content Grid */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Wheel */}
          <section className="lg:col-span-7 bg-white rounded-2xl border border-[#E6E1D6] p-5 sm:p-7 flex flex-col items-center">
            {/* Turn / Mode Status */}
            <div className="w-full flex flex-col items-center text-center mb-3">
              {mode === 'color' ? (
                <>
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    คิวการสุ่มสีของคุณ
                  </span>
                  <div className="mt-1.5 inline-flex items-center gap-2.5 px-5 py-2 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6]">
                    <span className="font-display text-xl font-bold text-zinc-900">
                      {myIdentity ? `ชื่อของคุณ: ${myIdentity}` : 'ยังไม่ได้เลือกชื่อ'}
                    </span>
                    {myAssignedColor && (
                      <span
                        className="px-2.5 py-0.5 rounded-md text-xs font-bold border border-black/15"
                        style={{
                          backgroundColor: myAssignedColor.hex,
                          color: myAssignedColor.text,
                        }}
                      >
                        ได้{myAssignedColor.name}แล้ว
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 mt-1.5">
                    เหลือสีในวงล้อ {ALL_COLORS.length - assignedCount} จาก{' '}
                    {ALL_COLORS.length} สี
                  </p>
                </>
              ) : (
                <>
                  <span className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                    ลุ้นรับเงินกองกลาง
                  </span>
                  <div className="mt-1.5 inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-amber-50 border border-amber-200">
                    <Trophy className="w-5 h-5 text-amber-700" />
                    <span className="font-display text-xl font-bold text-zinc-900">
                      รางวัลใหญ่ 450 บาท
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-1.5">
                    ผู้มีสิทธิ์ลุ้น {segments.length} คน
                  </p>
                </>
              )}
            </div>

            <WheelCanvas
              segments={segments}
              mode={mode}
              canSpin={canSpin}
              isSpinning={isSpinning}
              spinDisabledReason={spinDisabledReason}
              onSpinStart={handleSpinStart}
              onTick={playTickSound}
              onSpinComplete={handleSpinComplete}
              buttonLabel={spinButtonLabel}
            />
          </section>

          {/* Right: Results / History */}
          <aside className="lg:col-span-5">
            {mode === 'color' ? (
              <ColorResultsPanel
                assignments={assignments}
                myIdentity={myIdentity}
                onToast={showToast}
              />
            ) : (
              <PrizeHistoryPanel
                prizeHistory={prizeHistory}
                removeWinnerOnNext={removeWinnerOnNext}
                onToggleRemoveWinner={toggleRemoveWinner}
              />
            )}
          </aside>
        </main>
      </div>

      {/* Identity Selection Modal */}
      <IdentityModal
        isOpen={!myIdentity || isIdentityModalOpen}
        assignments={assignments}
        currentIdentity={myIdentity}
        onSelectIdentity={handleSelectIdentity}
        onClose={myIdentity ? () => setIsIdentityModalOpen(false) : null}
      />

      {/* Spin Result Modal */}
      <ResultModal result={modalResult} onClose={() => setModalResult(null)} />
    </div>
  );
}

export default App;
