import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, Image as ImageIcon, Palette, Sparkles, Table, X } from 'lucide-react';
import {
  LUCKY_COLORS_2569,
  LUCKY_COLOR_ASPECTS,
  LUCKY_COLOR_PALETTE,
  type DayOfWeekIndex,
  type LuckyColorAspectId,
  type LuckyColorId,
} from '../data/kindnessData';

interface LuckyColorModalProps {
  isOpen: boolean;
  initialDayIndex: DayOfWeekIndex;
  onClose: () => void;
}

const REFERENCE_IMAGE_PATH = '/assets/aistudio/detail-________________-2569.jpg_9e1224e5.webp';

export const LuckyColorModal: React.FC<LuckyColorModalProps> = ({
  isOpen,
  initialDayIndex,
  onClose,
}) => {
  const [selectedDay, setSelectedDay] = useState<DayOfWeekIndex>(initialDayIndex);
  const [focusAspect, setFocusAspect] = useState<LuckyColorAspectId | 'all'>('all');
  const [viewTab, setViewTab] = useState<'daily' | 'table'>('daily');
  const [showRefImage, setShowRefImage] = useState(false);
  const [copied, setCopied] = useState(false);

  const todayIndex = new Date().getDay() as DayOfWeekIndex;

  useEffect(() => {
    if (!isOpen) return;
    setSelectedDay(initialDayIndex);
    setViewTab('daily');
    setCopied(false);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, initialDayIndex, onClose]);

  if (!isOpen) return null;

  const dayData =
    LUCKY_COLORS_2569.find((d) => d.dayIndex === selectedDay) ?? LUCKY_COLORS_2569[0];

  const formatColorNames = (ids: LuckyColorId[]): string =>
    ids.map((id) => `สี${LUCKY_COLOR_PALETTE[id].name}`).join(' · ');

  const renderColorCircles = (ids: LuckyColorId[], size: 'sm' | 'md' = 'md') => {
    const dim = size === 'sm' ? 'w-5 h-5' : 'w-8 h-8';
    return (
      <div className="inline-flex items-center -space-x-1.5">
        {ids.map((id) => {
          const chip = LUCKY_COLOR_PALETTE[id];
          return (
            <span
              key={id}
              title={`สี${chip.name}`}
              className={`${dim} rounded-full inline-block shrink-0 shadow-xs`}
              style={{
                backgroundColor: chip.hex,
                border: `2px solid ${chip.borderHex ?? '#FFFFFF'}`,
              }}
              aria-hidden="true"
            />
          );
        })}
      </div>
    );
  };

  const handleCopyColors = async () => {
    const text = [
      `สีเสื้อมงคลประจำปี 2569 — ${dayData.dayName}${dayData.dayIndex === todayIndex ? ' (วันนี้)' : ''}`,
      `• การงาน: ${formatColorNames(dayData.work)}`,
      `• การเงิน: ${formatColorNames(dayData.money)}`,
      `• ความรัก: ${formatColorNames(dayData.love)}`,
      `• ผู้ใหญ่เมตตา: ${formatColorNames(dayData.elders)}`,
      `• กาลกิณี (ควรเลี่ยง): ${formatColorNames(dayData.unlucky)}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lucky-color-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl rounded-3xl bg-[#FFFDF9] border border-[#E5DAF8] shadow-2xl overflow-hidden animate-modal-unveil max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-[#4C1D95] via-[#5B21B6] to-[#6D28D9] text-white flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#FDE68A]">
              ตารางสีเสื้อมงคลประจำปี 2569 · ใส่แล้วเฮง เสริมดวงทั้งปี
            </p>
            <h3 id="lucky-color-modal-title" className="mt-0.5 text-lg sm:text-xl font-bold truncate">
              เช็คสีมงคลประจำวัน
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างเช็คสีมงคล"
            className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-navigation tabs */}
        <div className="px-6 py-3 bg-[#F7F3FF] border-b border-[#E5DAF8] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-[#DFD2FC]">
            <button
              type="button"
              onClick={() => setViewTab('daily')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                viewTab === 'daily'
                  ? 'bg-[#54229E] text-white'
                  : 'text-[#524963] hover:text-[#2A231E]'
              }`}
            >
              <Palette className="w-3.5 h-3.5" aria-hidden="true" />
              <span>เช็คสีรายวัน</span>
            </button>
            <button
              type="button"
              onClick={() => setViewTab('table')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                viewTab === 'table'
                  ? 'bg-[#54229E] text-white'
                  : 'text-[#524963] hover:text-[#2A231E]'
              }`}
            >
              <Table className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ตารางทั้งสัปดาห์ 2569</span>
            </button>
          </div>

          {dayData.dayIndex !== todayIndex && viewTab === 'daily' && (
            <button
              type="button"
              onClick={() => setSelectedDay(todayIndex)}
              className="text-xs font-semibold text-[#5B21B6] hover:underline cursor-pointer whitespace-nowrap"
            >
              กลับไปดูสีของวันนี้
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {viewTab === 'daily' ? (
            <>
              {/* Day Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#4A3F37]">เลือกวันเพื่อเช็คสีมงคล</p>
                  <span className="text-xs font-semibold text-[#5B21B6]">
                    {dayData.dayName}
                    {dayData.dayIndex === todayIndex ? ' (วันนี้)' : ''}
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {LUCKY_COLORS_2569.map((day) => {
                    const active = day.dayIndex === selectedDay;
                    const isToday = day.dayIndex === todayIndex;
                    return (
                      <button
                        key={day.dayIndex}
                        type="button"
                        onClick={() => setSelectedDay(day.dayIndex)}
                        className={`relative py-2.5 px-1 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 ${
                          active
                            ? 'bg-[#4C1D95] border-[#4C1D95] text-white shadow-sm scale-[1.02]'
                            : 'bg-white border-[#E5DAF8] text-[#2A231E] hover:border-[#B69DF8]'
                        }`}
                      >
                        <span
                          className="w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center"
                          style={{
                            backgroundColor: day.badgeBg,
                            color: day.badgeText,
                          }}
                        >
                          {day.shortLabel}
                        </span>
                        <span className="text-[11px] font-medium whitespace-nowrap">
                          {isToday ? 'วันนี้' : day.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Aspect Focus Filter */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-[#6B5E54] mr-1">เน้นด้าน:</span>
                <button
                  type="button"
                  onClick={() => setFocusAspect('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    focusAspect === 'all'
                      ? 'bg-[#2A231E] text-white'
                      : 'bg-[#FAF6F0] text-[#57493F] border border-[#E5D8C9] hover:text-[#2A231E]'
                  }`}
                >
                  ดูทุกด้าน
                </button>
                {LUCKY_COLOR_ASPECTS.map((aspect) => (
                  <button
                    key={aspect.id}
                    type="button"
                    onClick={() => setFocusAspect(aspect.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      focusAspect === aspect.id
                        ? 'bg-[#54229E] text-white'
                        : 'bg-[#FAF6F0] text-[#57493F] border border-[#E5D8C9] hover:text-[#2A231E]'
                    }`}
                  >
                    {aspect.label}
                  </button>
                ))}
              </div>

              {/* 4 Lucky Aspects Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {LUCKY_COLOR_ASPECTS.map((aspect) => {
                  const colorIds = dayData[aspect.id];
                  const isHighlighted = focusAspect === 'all' || focusAspect === aspect.id;
                  return (
                    <div
                      key={aspect.id}
                      className={`rounded-2xl border p-4 transition-all ${
                        isHighlighted
                          ? 'bg-[#FAF7FF] border-[#DFD2FC] opacity-100'
                          : 'bg-[#FAF8FC] border-[#EFEAF8] opacity-55'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-[#2E1065]">{aspect.label}</p>
                          <p className="text-[11px] text-[#6B5D84] mt-0.5">{aspect.subtitle}</p>
                        </div>
                        {renderColorCircles(colorIds, 'md')}
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-[#ECE4FA] flex flex-wrap items-center gap-2">
                        {colorIds.map((id) => {
                          const chip = LUCKY_COLOR_PALETTE[id];
                          return (
                            <span
                              key={id}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2A231E]"
                            >
                              <span
                                className="w-3 h-3 rounded-full inline-block"
                                style={{
                                  backgroundColor: chip.hex,
                                  border: `1px solid ${chip.borderHex ?? 'rgba(0,0,0,0.15)'}`,
                                }}
                                aria-hidden="true"
                              />
                              <span>สี{chip.name}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* กาลกิณี (Unlucky color) */}
              <div className="rounded-2xl bg-[#FFF5F5] border border-[#FECACA] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold text-[#991B1B]">
                      สีที่ควรหลีกเลี่ยง (กาลกิณี) · {dayData.dayName}
                    </p>
                    <p className="text-xs text-[#7F1D1D] mt-0.5">
                      เลี่ยงการใส่สี {formatColorNames(dayData.unlucky)} เป็นสีหลักของชุดในวันนี้
                    </p>
                  </div>
                </div>
                <div className="shrink-0">{renderColorCircles(dayData.unlucky, 'md')}</div>
              </div>

              {/* Styling & Mindful Tip */}
              <div className="rounded-2xl bg-[#FFF8F1] border border-[#F4DEC4] p-4 flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-[#9E340E] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold text-[#9E340E]">ไอเดียแต่งตัวเติมความมั่นใจ</p>
                  <p className="text-xs sm:text-sm text-[#57493F] mt-0.5 leading-relaxed">
                    {dayData.stylingTip}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#57493F]">
                  ตารางสีเสื้อมงคลครบทั้ง 7 วัน ประจำปี 2569 (คลิกที่แถวเพื่อดูรายละเอียดรายวัน)
                </p>
                <button
                  type="button"
                  onClick={() => setShowRefImage((v) => !v)}
                  className="px-3 py-1.5 rounded-xl bg-[#FAF4EE] border border-[#E5D8C8] hover:bg-[#F1E6DA] text-xs font-semibold text-[#2A231E] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{showRefImage ? 'ซ่อนภาพตารางต้นฉบับ' : 'ดูภาพตารางต้นฉบับ'}</span>
                </button>
              </div>

              {showRefImage && (
                <div className="rounded-2xl border border-[#EAE0D5] bg-[#FAF6F0] p-3 text-center">
                  <img
                    src={REFERENCE_IMAGE_PATH}
                    alt="ตารางสีเสื้อมงคลประจำปี 2569 ใส่แล้วเฮง เสริมดวงทั้งปี"
                    referrerPolicy="no-referrer"
                    className="max-h-96 mx-auto rounded-xl object-contain"
                  />
                </div>
              )}

              <div className="overflow-x-auto rounded-2xl border border-[#E5DAF8]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#4C1D95] text-white">
                      <th className="py-2.5 px-3 font-semibold">วัน</th>
                      <th className="py-2.5 px-3 font-semibold text-center">การงาน</th>
                      <th className="py-2.5 px-3 font-semibold text-center">การเงิน</th>
                      <th className="py-2.5 px-3 font-semibold text-center">ความรัก</th>
                      <th className="py-2.5 px-3 font-semibold text-center">ผู้ใหญ่เมตตา</th>
                      <th className="py-2.5 px-3 font-semibold text-center bg-[#991B1B]">กาลกิณี</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8FA] bg-white">
                    {LUCKY_COLORS_2569.map((row) => {
                      const isToday = row.dayIndex === todayIndex;
                      return (
                        <tr
                          key={row.dayIndex}
                          onClick={() => {
                            setSelectedDay(row.dayIndex);
                            setViewTab('daily');
                          }}
                          className={`cursor-pointer transition-colors ${
                            isToday ? 'bg-[#F7F3FF]' : 'hover:bg-[#FAF8FF]'
                          }`}
                        >
                          <td className="py-2.5 px-3 font-semibold whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <span
                                className="w-6 h-6 rounded-full text-[11px] font-bold inline-flex items-center justify-center shrink-0"
                                style={{ backgroundColor: row.badgeBg, color: row.badgeText }}
                              >
                                {row.shortLabel}
                              </span>
                              <span className="text-[#2A231E]">
                                {row.dayName}
                                {isToday ? ' (วันนี้)' : ''}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <div className="flex flex-col items-center gap-1">
                              {renderColorCircles(row.work, 'sm')}
                              <span className="text-[10px] text-[#57493F]">
                                {row.work.map((c) => LUCKY_COLOR_PALETTE[c].name).join('/')}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <div className="flex flex-col items-center gap-1">
                              {renderColorCircles(row.money, 'sm')}
                              <span className="text-[10px] text-[#57493F]">
                                {row.money.map((c) => LUCKY_COLOR_PALETTE[c].name).join('/')}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <div className="flex flex-col items-center gap-1">
                              {renderColorCircles(row.love, 'sm')}
                              <span className="text-[10px] text-[#57493F]">
                                {row.love.map((c) => LUCKY_COLOR_PALETTE[c].name).join('/')}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <div className="flex flex-col items-center gap-1">
                              {renderColorCircles(row.elders, 'sm')}
                              <span className="text-[10px] text-[#57493F]">
                                {row.elders.map((c) => LUCKY_COLOR_PALETTE[c].name).join('/')}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-center bg-[#FFF8F8]">
                            <div className="flex flex-col items-center gap-1">
                              {renderColorCircles(row.unlucky, 'sm')}
                              <span className="text-[10px] text-[#991B1B]">
                                {row.unlucky.map((c) => LUCKY_COLOR_PALETTE[c].name).join('/')}
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#F7F3FF] border-t border-[#E5DAF8] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyColors}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#DFD2FC] hover:bg-[#EFE9FD] text-xs font-semibold text-[#4C1D95] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'คัดลอกสีมงคลแล้ว' : `คัดลอกสีมงคล${dayData.dayName}`}</span>
          </button>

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
