import type { Icon, IconWeight } from '@phosphor-icons/react';
// Per-icon imports keep the dev server and the test run from loading all 1,500 icons.
import { BookOpenIcon } from '@phosphor-icons/react/dist/csr/BookOpen';
import { BackspaceIcon } from '@phosphor-icons/react/dist/csr/Backspace';
import { CalendarDotsIcon } from '@phosphor-icons/react/dist/csr/CalendarDots';
import { CaretLeftIcon } from '@phosphor-icons/react/dist/csr/CaretLeft';
import { CaretRightIcon } from '@phosphor-icons/react/dist/csr/CaretRight';
import { ChartBarIcon } from '@phosphor-icons/react/dist/csr/ChartBar';
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check';
import { CircleHalfIcon } from '@phosphor-icons/react/dist/csr/CircleHalf';
import { CompassIcon } from '@phosphor-icons/react/dist/csr/Compass';
import { ConfettiIcon } from '@phosphor-icons/react/dist/csr/Confetti';
import { DotsThreeIcon } from '@phosphor-icons/react/dist/csr/DotsThree';
import { DownloadSimpleIcon } from '@phosphor-icons/react/dist/csr/DownloadSimple';
import { EyeSlashIcon } from '@phosphor-icons/react/dist/csr/EyeSlash';
import { FileCsvIcon } from '@phosphor-icons/react/dist/csr/FileCsv';
import { FlameIcon } from '@phosphor-icons/react/dist/csr/Flame';
import { HeartIcon } from '@phosphor-icons/react/dist/csr/Heart';
import { HouseIcon } from '@phosphor-icons/react/dist/csr/House';
import { InfoIcon } from '@phosphor-icons/react/dist/csr/Info';
import { LeafIcon } from '@phosphor-icons/react/dist/csr/Leaf';
import { LockSimpleIcon } from '@phosphor-icons/react/dist/csr/LockSimple';
import { LockSimpleOpenIcon } from '@phosphor-icons/react/dist/csr/LockSimpleOpen';
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';
import { MinusIcon } from '@phosphor-icons/react/dist/csr/Minus';
import { MoonStarsIcon } from '@phosphor-icons/react/dist/csr/MoonStars';
import { PencilSimpleIcon } from '@phosphor-icons/react/dist/csr/PencilSimple';
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus';
import { SlidersHorizontalIcon } from '@phosphor-icons/react/dist/csr/SlidersHorizontal';
import { SparkleIcon } from '@phosphor-icons/react/dist/csr/Sparkle';
import { TimerIcon } from '@phosphor-icons/react/dist/csr/Timer';
import { TrashIcon } from '@phosphor-icons/react/dist/csr/Trash';
import { TranslateIcon } from '@phosphor-icons/react/dist/csr/Translate';
import { UploadSimpleIcon } from '@phosphor-icons/react/dist/csr/UploadSimple';
import { XIcon } from '@phosphor-icons/react/dist/csr/X';

const GLYPHS = {
  // controls
  back: CaretLeftIcon,
  chevron: CaretRightIcon,
  plus: PlusIcon,
  minus: MinusIcon,
  check: CheckIcon,
  close: XIcon,
  more: DotsThreeIcon,
  search: MagnifyingGlassIcon,
  lock: LockSimpleIcon,
  unlock: LockSimpleOpenIcon,
  pencil: PencilSimpleIcon,
  backspace: BackspaceIcon,
  // tabs
  home: HouseIcon,
  timeline: BookOpenIcon,
  insights: ChartBarIcon,
  settings: SlidersHorizontalIcon,
  // content
  sparkle: SparkleIcon,
  heart: HeartIcon,
  calendar: CalendarDotsIcon,
  flame: FlameIcon,
  confetti: ConfettiIcon,
  leaf: LeafIcon,
  compass: CompassIcon,
  moonStars: MoonStarsIcon,
  // settings and data
  timer: TimerIcon,
  eyeSlash: EyeSlashIcon,
  appearance: CircleHalfIcon,
  language: TranslateIcon,
  download: DownloadSimpleIcon,
  upload: UploadSimpleIcon,
  csv: FileCsvIcon,
  trash: TrashIcon,
  info: InfoIcon,
} satisfies Record<string, Icon>;

export type GlyphName = keyof typeof GLYPHS;

interface GlyphProps {
  name: GlyphName;
  size?: number;
  /** Controls use `bold`; content glyphs use `fill` (§4 Glyphs). */
  weight?: IconWeight;
  className?: string;
}

/** A decorative glyph in the current text colour. Give the surrounding control a label. */
export function Glyph({ name, size = 16, weight = 'fill', className }: GlyphProps) {
  const Component = GLYPHS[name];
  return <Component size={size} weight={weight} className={className} aria-hidden="true" focusable="false" />;
}
