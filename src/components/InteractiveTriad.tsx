import React from 'react';
import { Sparkles, Palette, Compass, Sun } from 'lucide-react';
import {
  EncouragementJarSvg,
  LuckyColorPaletteSvg,
  DailyHoroscopeThumbSvg,
  SeamSiCupSvg,
} from './Illustrations';
import {
  LUCKY_COLORS_2569,
  LUCKY_COLOR_PALETTE,
  type DailyHoroscopeReading,
  type DayOfWeekIndex,
} from '../data/kindnessData';

interface InteractiveTriadProps {
  jarCount: number;
  colorCount: number;
  seamsiCount: number;
  horoscopeCount: number;
  latestHoroscope: DailyHoroscopeReading | null;
  isJarShaking: boolean;
  isSeamSiShaking: boolean;
  launchingType?: 'jar' | 'color' | 'seamsi' | 'horoscope' | null;
  onDrawJar: () => void;
  onOpenLuckyColor: (dayIndex?: DayOfWeekIndex) => void;
  onDrawSeamSi: () => void;
  onOpenHoroscope: () => void;
}

export const InteractiveTriad: React.FC<InteractiveTriadProps> = ({
  jarCount,
  colorCount,
  seamsiCount,
  horoscopeCount,
  latestHoroscope,
  isJarShaking,
  isSeamSiShaking,
  launchingType = null,
  onDrawJar,
  onOpenLuckyColor,
  onDrawSeamSi,
  onOpenHoroscope,
}) => {
  const todayIndex = new Date().getDay() as DayOfWeekIndex;
  const todayColors =
    LUCKY_COLORS_2569.find((d) => d.dayIndex === todayIndex) ?? LUCKY_COLORS_2569[0];

  return (
    <section id="activities" aria-labelledby="activities-heading" className="w-full max-w-[1320px] mx-auto px-4 sm:px-6">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-amber-800/80 tracking-wide">พื้นที่เติมพลังใจประจำวัน</p>
          <h2 id="activities-heading" className="text-2xl sm:text-3xl font-bold text-[#2A231E] tracking-tight">
            เลือกกิจกรรมที่อยากเติมใจวันนี้
          </h2>
        </div>
        <p className="text-sm text-[#6B5E54]">
          ครบ 4 กิจกรรมเพื่อความอ่อนโยนและกำลังใจเชิงบวก
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
        {/* Card 1 (Swapped from Card 4): เช็คดวงในแต่ละวัน */}
        <article
          className={`group relative flex flex-col justify-between rounded-3xl bg-[#FFF4F2] border border-[#F8C8C0] p-5 sm:p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
            launchingType === 'horoscope' ? 'animate-card-ignite ring-2 ring-rose-400/80 shadow-lg' : ''
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#B83B28] mb-4">
              <span className="truncate">ฟีเจอร์ที่ 1 · เช็คดวงในแต่ละวัน</span>
              <span className="tabular-nums text-[#8F5C54] shrink-0">เช็คดวง {horoscopeCount.toLocaleString()}</span>
            </div>

            <button
              type="button"
              onClick={onOpenHoroscope}
              aria-label="เปิดฟีเจอร์เช็คดวงในแต่ละวัน"
              className="w-full py-2 flex items-center justify-center rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B83B28] cursor-pointer"
            >
              <DailyHoroscopeThumbSvg />
            </button>

            <h3 className="mt-4 text-xl font-bold text-[#2A231E] text-center">
              เช็คดวงในแต่ละวัน
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#5E4946] text-center">
              ดูดวงรายวันแยกตามวันเกิด ทั้งการงาน การเงิน ความรัก สุขภาพ และการทำนายตัวเลขประจำวัน
            </p>
            {latestHoroscope && (
              <p className="mt-2 text-xs font-medium text-[#B83B28] text-center truncate">
                {latestHoroscope.dayName} · {latestHoroscope.auraLevel}
              </p>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-[#F6D8D3]">
            <button
              type="button"
              onClick={onOpenHoroscope}
              className="w-full min-h-[46px] px-4 py-3 rounded-2xl bg-[#C94A38] hover:bg-[#AA3929] active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer whitespace-nowrap"
            >
              <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>เช็คดวงในแต่ละวัน</span>
            </button>
          </div>
        </article>

        {/* Card 2 (Swapped from Card 3): เช็คสีมงคลประจำวัน (2569) */}
        <article
          className={`group relative flex flex-col justify-between rounded-3xl bg-[#F7F3FF] border border-[#DFD2FC] p-5 sm:p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
            launchingType === 'color' ? 'animate-card-ignite ring-2 ring-violet-400/80 shadow-lg' : ''
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#5B21B6] mb-4">
              <span className="truncate">ฟีเจอร์ที่ 2 · สีเสื้อมงคล 2569</span>
              <span className="tabular-nums text-[#6B5D84] shrink-0">เช็คแล้ว {colorCount.toLocaleString()}</span>
            </div>

            <button
              type="button"
              onClick={() => onOpenLuckyColor(todayIndex)}
              aria-label="เปิดตารางเช็คสีเสื้อมงคลประจำวัน 2569"
              className="w-full py-1 flex items-center justify-center rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B21B6] cursor-pointer"
            >
              <LuckyColorPaletteSvg />
            </button>

            <h3 className="mt-3 text-xl font-bold text-[#2A231E] text-center">
              เช็คสีมงคลประจำวัน
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#524963] text-center">
              เช็คสีเสื้อมงคลประจำปี 2569 ทั้งการงาน การเงิน ความรัก ผู้ใหญ่เมตตา และสีกาลกิณี
            </p>

            {/* Quick Day Buttons + Today preview */}
            <div className="mt-3 flex items-center justify-center gap-1">
              {LUCKY_COLORS_2569.map((day) => {
                const isToday = day.dayIndex === todayIndex;
                return (
                  <button
                    key={day.dayIndex}
                    type="button"
                    onClick={() => onOpenLuckyColor(day.dayIndex)}
                    aria-label={`เช็คสีมงคล${day.dayName}`}
                    className={`w-7 h-7 rounded-full text-[11px] font-bold transition-transform hover:scale-110 cursor-pointer flex items-center justify-center ${
                      isToday ? 'ring-2 ring-[#5B21B6] ring-offset-1' : 'opacity-85 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: day.badgeBg, color: day.badgeText }}
                  >
                    {day.shortLabel}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-center text-[#5B21B6] font-medium truncate">
              {todayColors.dayName}: งาน {todayColors.work.map((c) => LUCKY_COLOR_PALETTE[c].name).join('/')} · เงิน {todayColors.money.map((c) => LUCKY_COLOR_PALETTE[c].name).join('/')}
            </p>
          </div>

          <div className="mt-4 pt-4 border-t border-[#E6DCFB]">
            <button
              type="button"
              onClick={() => onOpenLuckyColor(todayIndex)}
              className="w-full min-h-[46px] px-4 py-3 rounded-2xl bg-[#54229E] hover:bg-[#431982] active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer whitespace-nowrap"
            >
              <Palette className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>เช็คสีมงคลประจำวัน</span>
            </button>
          </div>
        </article>

        {/* Card 3 (Swapped from Card 2): เซียมซีใจฟู */}
        <article
          className={`group relative flex flex-col justify-between rounded-3xl bg-[#EFFCF5] border border-[#BEEFD4] p-5 sm:p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
            launchingType === 'seamsi' ? 'animate-card-ignite ring-2 ring-emerald-400/80 shadow-lg' : ''
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#065F46] mb-4">
              <span className="truncate">ฟีเจอร์ที่ 3 · เซียมซีใจฟู</span>
              <span className="tabular-nums text-[#476E60] shrink-0">เสี่ยงทาย {seamsiCount.toLocaleString()}</span>
            </div>

            <button
              type="button"
              onClick={onDrawSeamSi}
              aria-label="กดที่กระบอกเซียมซีเพื่อเขย่าเซียมซีใจฟู"
              className="w-full py-2 flex items-center justify-center rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#065F46] cursor-pointer"
            >
              <SeamSiCupSvg isAnimating={isSeamSiShaking} />
            </button>

            <h3 className="mt-4 text-xl font-bold text-[#2A231E] text-center">
              เซียมซีใจฟู
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#425B51] text-center">
              เขย่ากระบอกเซียมซีรับใบคำคมสร้างกำลังใจ ทุกหมายเลขเป็นพลังบวกและให้ความหวัง ไม่มีคำเตือนเชิงลบ
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-[#D3F3E2]">
            <button
              type="button"
              onClick={onDrawSeamSi}
              disabled={isSeamSiShaking}
              className="w-full min-h-[46px] px-4 py-3 rounded-2xl bg-[#0B5D42] hover:bg-[#084933] active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer disabled:opacity-75 whitespace-nowrap"
            >
              <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isSeamSiShaking ? 'กำลังเขย่าเซียมซี...' : 'เขย่าเซียมซีใจฟู'}</span>
            </button>
          </div>
        </article>

        {/* Card 4 (Swapped from Card 1): โหลสุ่มข้อความ */}
        <article
          className={`group relative flex flex-col justify-between rounded-3xl bg-[#FFF6EC] border border-[#FAD6AF] p-5 sm:p-6 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
            launchingType === 'jar' ? 'animate-card-ignite ring-2 ring-amber-400/80 shadow-lg' : ''
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#9A4215] mb-4">
              <span className="truncate">ฟีเจอร์ที่ 4 · โหลกำลังใจ</span>
              <span className="tabular-nums text-[#7C5A46] shrink-0">สุ่มรวม {jarCount.toLocaleString()}</span>
            </div>

            <button
              type="button"
              onClick={onDrawJar}
              aria-label="กดที่โหลเพื่อหยิบข้อความจากโหลกำลังใจ"
              className="w-full py-2 flex items-center justify-center rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412] cursor-pointer"
            >
              <EncouragementJarSvg isAnimating={isJarShaking} />
            </button>

            <h3 className="mt-4 text-xl font-bold text-[#2A231E] text-center">
              โหลสุ่มข้อความ
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#57493F] text-center">
              หยิบข้อความให้กำลังใจ คำชื่นชม และคำขอบคุณที่อบอุ่นหัวใจขึ้นมา 1 ชิ้น
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-[#F4DEC4]">
            <button
              type="button"
              onClick={onDrawJar}
              disabled={isJarShaking}
              className="w-full min-h-[46px] px-4 py-3 rounded-2xl bg-[#9E340E] hover:bg-[#842909] active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer disabled:opacity-75 whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isJarShaking ? 'กำลังหยิบข้อความ...' : 'หยิบข้อความจากโหล'}</span>
            </button>
          </div>
        </article>
      </div>
    </section>
  );
};
