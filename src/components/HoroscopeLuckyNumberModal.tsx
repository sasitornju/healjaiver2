import React, { useEffect, useState } from 'react';
import {
  Activity,
  Briefcase,
  CalendarDays,
  Check,
  Compass,
  Copy,
  Download,
  Hash,
  Heart,
  RefreshCw,
  Sparkles,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import {
  BIRTH_DAY_PROFILES,
  getDailyHoroscopeReading,
  getLocalDateKey,
  type DailyHoroscopeReading,
  type DayOfWeekIndex,
} from '../data/kindnessData';

interface HoroscopeLuckyNumberModalProps {
  isOpen: boolean;
  initialDayIndex: DayOfWeekIndex;
  latestReading: DailyHoroscopeReading | null;
  onClose: () => void;
  onHoroscopeChecked: (reading: DailyHoroscopeReading) => void;
}

export const HoroscopeLuckyNumberModal: React.FC<HoroscopeLuckyNumberModalProps> = ({
  isOpen,
  initialDayIndex,
  latestReading,
  onClose,
  onHoroscopeChecked,
}) => {
  const [selectedDay, setSelectedDay] = useState<DayOfWeekIndex>(
    latestReading?.dayIndex ?? initialDayIndex
  );
  const [viewMode, setViewMode] = useState<'single' | 'all7'>('single');
  const [variantSeed, setVariantSeed] = useState(0);
  const [copied, setCopied] = useState(false);

  const dateKey = getLocalDateKey();
  const reading = getDailyHoroscopeReading(selectedDay, dateKey, variantSeed);
  const selectedProfile =
    BIRTH_DAY_PROFILES.find((p) => p.dayIndex === selectedDay) ?? BIRTH_DAY_PROFILES[0];

  useEffect(() => {
    if (!isOpen) return;
    setCopied(false);
    setViewMode('single');
    if (latestReading) {
      setSelectedDay(latestReading.dayIndex);
    } else {
      setSelectedDay(initialDayIndex);
    }

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, initialDayIndex, latestReading, onClose]);

  if (!isOpen) return null;

  const thaiTodayLabel = new Date().toLocaleDateString('th-TH', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const handleSelectBirthDay = (dayIdx: DayOfWeekIndex, switchToSingle = false) => {
    setSelectedDay(dayIdx);
    setVariantSeed(0);
    if (switchToSingle) {
      setViewMode('single');
    }
    const nextReading = getDailyHoroscopeReading(dayIdx, dateKey, 0);
    onHoroscopeChecked(nextReading);
  };

  const handleRefreshHoroscope = () => {
    const nextSeed = variantSeed + 1;
    setVariantSeed(nextSeed);
    const nextReading = getDailyHoroscopeReading(selectedDay, dateKey, nextSeed);
    onHoroscopeChecked(nextReading);
  };

  const handleCopySummary = async () => {
    const lines = [
      `ดูดวงรายวัน (${thaiTodayLabel}) — ${reading.dayName}`,
      `${reading.headline} (${reading.auraLevel})`,
      `• การงาน: ${reading.work}`,
      `• การเงิน: ${reading.money}`,
      `• ความรัก: ${reading.love}`,
      `• สุขภาพ: ${reading.health}`,
      `• การทำนายตัวเลขประจำวัน: ${reading.luckyNumbers.join('  ')}`,
      `• เคล็ดลับเสริมดวง: ${reading.advice}`,
      `• ทิศมงคล: ${reading.luckyDirection} · ช่วงเวลาดี: ${reading.luckyTime}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 760;
    canvas.height = 1040;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 0, 1040);
    grad.addColorStop(0, '#3B185F');
    grad.addColorStop(0.55, '#2A1449');
    grad.addColorStop(1, '#1E1035');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 760, 1040);

    ctx.strokeStyle = '#E6B85C';
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 28, 704, 984);
    ctx.lineWidth = 2;
    ctx.strokeRect(44, 44, 672, 952);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F5D782';
    ctx.font = 'bold 22px "IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';
    ctx.fillText('ดูดวงรายวัน · เช็คดวงในแต่ละวัน', 380, 95);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 36px "IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';
    ctx.fillText(reading.dayName, 380, 150);

    ctx.fillStyle = '#FDE68A';
    ctx.font = '600 18px "IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';
    ctx.fillText(`${reading.auraLevel} · ${selectedProfile.elementLabel}`, 380, 186);

    const wrapText = (
      text: string,
      x: number,
      startY: number,
      maxWidth: number,
      lineHeight: number,
      maxLines = 3
    ) => {
      const words = text.split(' ');
      let line = '';
      let y = startY;
      let linesUsed = 1;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxWidth && line) {
          ctx.fillText(line, x, y);
          line = word;
          y += lineHeight;
          linesUsed += 1;
          if (linesUsed > maxLines) break;
        } else {
          line = test;
        }
      }
      if (line && linesUsed <= maxLines) ctx.fillText(line, x, y);
      return y;
    };

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 22px "IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';
    wrapText(`“${reading.headline}”`, 380, 242, 580, 32, 2);

    const sections: Array<{ title: string; body: string; y: number }> = [
      { title: 'การงาน', body: reading.work, y: 320 },
      { title: 'การเงิน', body: reading.money, y: 440 },
      { title: 'ความรัก', body: reading.love, y: 560 },
      { title: 'สุขภาพ', body: reading.health, y: 680 },
    ];

    ctx.textAlign = 'left';
    sections.forEach((sec) => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(72, sec.y, 616, 102);
      ctx.strokeStyle = 'rgba(230, 184, 92, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(72, sec.y, 616, 102);

      ctx.fillStyle = '#F5D782';
      ctx.font = 'bold 17px "IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';
      ctx.fillText(sec.title, 94, sec.y + 28);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '400 16px "IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';
      wrapText(sec.body, 94, sec.y + 54, 572, 24, 2);
    });

    // Lucky numbers row in canvas
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(72, 796, 616, 68);
    ctx.strokeStyle = '#E6B85C';
    ctx.strokeRect(72, 796, 616, 68);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F5D782';
    ctx.font = 'bold 16px "IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';
    ctx.fillText(`การทำนายตัวเลขประจำวัน: ${reading.luckyNumbers.join('     ')}`, 380, 836);

    ctx.fillStyle = '#FDE68A';
    ctx.font = '600 15px "IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';
    ctx.fillText(`เคล็ดลับเสริมดวง: ${reading.advice.slice(0, 75)}`, 380, 902);

    ctx.fillStyle = '#E5DCFA';
    ctx.font = '500 15px "IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';
    ctx.fillText(`ส่งใจ · Give & Grow · ${thaiTodayLabel}`, 380, 952);

    const link = document.createElement('a');
    link.download = `horoscope-${dateKey}-day-${selectedDay}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="horoscope-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl rounded-3xl bg-[#FFFDFB] border border-[#F5DDD2] shadow-2xl overflow-hidden animate-modal-unveil max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-[#9E340E] via-[#B83B28] to-[#C94A38] text-white flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#FDE68A] truncate">
              ดูดวงรายวัน ประจำ{thaiTodayLabel}
            </p>
            <h3 id="horoscope-modal-title" className="mt-0.5 text-lg sm:text-xl font-bold truncate">
              เช็คดวงในแต่ละวัน
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างเช็คดวงในแต่ละวัน"
            className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* View Mode & Refresh Bar */}
        <div className="px-6 py-3 bg-[#FFF4F2] border-b border-[#F5DDD2] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-[#F2C9C1]">
            <button
              type="button"
              onClick={() => setViewMode('single')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'single'
                  ? 'bg-[#C94A38] text-white'
                  : 'text-[#5E4946] hover:text-[#2A231E]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              <span>เช็คดวงตามวันเกิด</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('all7')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'all7'
                  ? 'bg-[#C94A38] text-white'
                  : 'text-[#5E4946] hover:text-[#2A231E]'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ดูดวงครบทั้ง 7 วัน</span>
            </button>
          </div>

          {viewMode === 'single' && (
            <button
              type="button"
              onClick={handleRefreshHoroscope}
              className="px-3 py-1.5 rounded-xl bg-white border border-[#EED3CD] hover:bg-[#FAF1EE] text-xs font-semibold text-[#9E340E] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>เปิดคำทำนายอีกมุมมอง</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {viewMode === 'single' ? (
            <>
              {/* Birth Day Selector (Sunday -> Saturday) */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#4A3F37]">เลือกวันเกิดของคุณ</p>
                <div className="flex flex-wrap gap-1.5">
                  {BIRTH_DAY_PROFILES.map((profile) => {
                    const active = profile.dayIndex === selectedDay;
                    return (
                      <button
                        key={profile.dayIndex}
                        type="button"
                        onClick={() => handleSelectBirthDay(profile.dayIndex)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                          active
                            ? 'bg-[#2A231E] border-[#2A231E] text-white shadow-xs'
                            : 'bg-white border-[#EADAD4] text-[#4A3F37] hover:border-[#C94A38]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                          style={{ backgroundColor: profile.badgeColor }}
                          aria-hidden="true"
                        />
                        <span>วัน{profile.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Daily Summary Hero Banner (Thairath Daily Editorial Style) */}
              <div className="rounded-2xl bg-gradient-to-br from-[#3B185F] to-[#231042] text-white p-5 border border-[#E6B85C]/60 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#FDE68A]">
                  <span className="font-semibold">ดูดวง{reading.dayName}</span>
                  <span className="font-semibold tabular-nums">{reading.auraLevel}</span>
                </div>
                <h4 className="text-lg sm:text-xl font-bold leading-snug">
                  “{reading.headline}”
                </h4>
                <p className="text-xs sm:text-sm text-[#E5DCFA] leading-relaxed">
                  {reading.overall}
                </p>

                {/* Daily Digit Prediction (การทำนายตัวเลขประจำวัน: 3 ชุด 2 หลัก) */}
                <div className="pt-3 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-[#F5D782] font-semibold flex items-center gap-1">
                      <Hash className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>การทำนายตัวเลขประจำวัน:</span>
                    </span>
                    <div className="inline-flex items-center gap-1.5">
                      {reading.luckyNumbers.map((num) => (
                        <span
                          key={num}
                          className="px-2.5 py-0.5 rounded-lg bg-white/15 border border-[#F5D782]/50 font-bold text-white tabular-nums tracking-wider"
                        >
                          {num}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-[#E5DCFA]">
                    <Compass className="w-3.5 h-3.5 text-[#F5D782]" aria-hidden="true" />
                    <span>{reading.luckyDirection}</span>
                  </div>
                </div>
              </div>

              {/* 4 Daily Pillars: การงาน / การเงิน / ความรัก / สุขภาพ */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="rounded-2xl bg-[#FFF8F1] border border-[#F4DEC4] p-4 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#9E340E]">
                    <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>การงาน</span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#57493F] leading-relaxed">{reading.work}</p>
                </div>

                <div className="rounded-2xl bg-[#EFFCF5] border border-[#BEEFD4] p-4 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#065F46]">
                    <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>การเงิน</span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#3F564D] leading-relaxed">{reading.money}</p>
                </div>

                <div className="rounded-2xl bg-[#FFF4F6] border border-[#F9D0DA] p-4 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#9D174D]">
                    <Heart className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>ความรัก</span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#5E424D] leading-relaxed">{reading.love}</p>
                </div>

                <div className="rounded-2xl bg-[#F4F8FF] border border-[#D3E2FA] p-4 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#1E40AF]">
                    <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>สุขภาพ</span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#3E4C63] leading-relaxed">{reading.health}</p>
                </div>
              </div>

              {/* Daily Merit & Auspicious Tip */}
              <div className="rounded-2xl bg-[#FAF6F0] border border-[#EAE0D5] p-4 flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-[#C94A38] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold text-[#9E340E]">เคล็ดลับเสริมดวงวันนี้</p>
                  <p className="text-xs sm:text-sm text-[#57493F] mt-0.5 leading-relaxed">
                    {reading.advice}
                  </p>
                </div>
              </div>
            </>
          ) : (
            /* Overview of all 7 birth days — Thairath Daily Horoscope Layout */
            <div className="space-y-3.5">
              <p className="text-xs text-[#6B5E54]">
                สรุปดวงรายวันครบทั้ง 7 วันเกิด ประจำ{thaiTodayLabel} (กดที่วันเกิดเพื่อเปิดอ่านฉบับเต็มและดาวน์โหลดการ์ด)
              </p>

              <div className="space-y-3">
                {BIRTH_DAY_PROFILES.map((profile) => {
                  const dayReading = getDailyHoroscopeReading(profile.dayIndex, dateKey, 0);
                  const isSelected = profile.dayIndex === selectedDay;
                  return (
                    <button
                      key={profile.dayIndex}
                      type="button"
                      onClick={() => handleSelectBirthDay(profile.dayIndex, true)}
                      className={`w-full text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#FFF7F5] border-[#E0A99F] shadow-xs'
                          : 'bg-white border-[#ECE3DA] hover:border-[#D9B8B0] hover:bg-[#FFFDFB]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full inline-block shrink-0"
                            style={{ backgroundColor: profile.badgeColor }}
                            aria-hidden="true"
                          />
                          <span className="text-sm font-bold text-[#2A231E]">
                            ดูดวง{profile.dayName}
                          </span>
                        </div>
                        <div className="inline-flex items-center gap-2">
                          <span className="text-xs font-bold text-[#B83B28] tabular-nums">
                            เลขประจำวัน: {dayReading.luckyNumbers.join(' · ')}
                          </span>
                          <span className="text-xs font-semibold text-[#6B5E54] tabular-nums">
                            {dayReading.auraLevel}
                          </span>
                        </div>
                      </div>

                      <p className="mt-1.5 text-xs sm:text-sm font-semibold text-[#4A3F37]">
                        “{dayReading.headline}”
                      </p>

                      <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-[#57493F]">
                        <p className="line-clamp-2">
                          <strong className="text-[#9E340E]">การงาน:</strong> {dayReading.work}
                        </p>
                        <p className="line-clamp-2">
                          <strong className="text-[#065F46]">การเงิน:</strong> {dayReading.money}
                        </p>
                        <p className="line-clamp-2">
                          <strong className="text-[#9D174D]">ความรัก:</strong> {dayReading.love}
                        </p>
                        <p className="line-clamp-2">
                          <strong className="text-[#1E40AF]">สุขภาพ:</strong> {dayReading.health}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#FAF4EE] border-t border-[#EFE5DB] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCard}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-[#DDD2C3] hover:bg-[#F3ECE1] text-xs font-semibold text-[#2A231E] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ดาวน์โหลดการ์ด (PNG)</span>
            </button>

            <button
              type="button"
              onClick={handleCopySummary}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-[#DDD2C3] hover:bg-[#F3ECE1] text-xs font-semibold text-[#2A231E] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'คัดลอกแล้ว' : 'คัดลอกผลดูดวง'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-[#2A231E] hover:bg-[#40352E] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
};
