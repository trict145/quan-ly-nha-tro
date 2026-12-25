export const ZMIN = 0.8, ZMAX = 1.3
const clamp = (v: number) => Math.round(Math.max(ZMIN, Math.min(ZMAX, v)) * 20) / 20 // bước 5%

/** Cụm thu phóng ngang gọn: − thanh trượt + % */
export default function ZoomBar({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const btn = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-card text-2xl font-bold leading-none text-accent shadow-soft active:translate-y-px disabled:opacity-40'
  return <div className="ml-auto flex w-[232px] shrink-0 items-center gap-1.5">
    <button className={btn} aria-label="Thu nhỏ" disabled={value <= ZMIN} onClick={() => onChange(clamp(value - 0.1))}>−</button>
    <input type="range" className="h-11 min-w-0 flex-1 accent-[rgb(29,86,204)]" aria-label="Cỡ thẻ phòng" min={ZMIN * 100} max={ZMAX * 100} step={5} value={Math.round(value * 100)} onChange={e => onChange(clamp(+e.target.value / 100))} />
    <button className={btn} aria-label="Phóng to" disabled={value >= ZMAX} onClick={() => onChange(clamp(value + 0.1))}>+</button>
    <output className="w-11 text-right text-sm font-bold tabular-nums">{Math.round(value * 100)}%</output>
  </div>
}
