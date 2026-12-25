// Icon 3D: Microsoft Fluent Emoji (giấy phép MIT), nhúng thẳng vào tệp
import house from '../assets/house.webp'
import door from '../assets/door.webp'
import key from '../assets/key.webp'
import people from '../assets/people.webp'
import bolt from '../assets/bolt.webp'
import bulb from '../assets/bulb.webp'
import money from '../assets/money.webp'
import save from '../assets/save.webp'
import plus from '../assets/plus.webp'
import puzzle from '../assets/puzzle.webp'
import book from '../assets/book.webp'
import ruler from '../assets/ruler.webp'
const ICONS = { house, door, key, people, bolt, bulb, money, save, plus, puzzle, book, ruler }
export type IconName = keyof typeof ICONS
export const Icon = ({ name, size = 28, className = '' }: { name: IconName; size?: number; className?: string }) =>
  <img src={ICONS[name]} width={size} height={size} alt="" aria-hidden draggable={false}
    className={`pointer-events-none select-none shrink-0 drop-shadow-[0_3px_3px_rgba(15,23,42,.22)] ${className}`} />
