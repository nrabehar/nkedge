import { trend } from './icons/trend';
import { ray } from './icons/ray';
import { extended } from './icons/extended';
import { horizontal } from './icons/horizontal';
import { horizontalRay } from './icons/horizontalRay';
import { vertical } from './icons/vertical';
import { channel } from './icons/channel';
import { pitchfork } from './icons/pitchfork';
import { fib } from './icons/fib';
import { rectangle } from './icons/rectangle';
import { long } from './icons/long';
import { short } from './icons/short';
import { note } from './icons/note';
import { measure } from './icons/measure';
import { cross } from './icons/cross';
import { fibExtension } from './icons/fibExtension';
import { triangle } from './icons/triangle';
import { priceRange } from './icons/priceRange';
import { dateRange } from './icons/dateRange';
import { arrow } from './icons/arrow';
import { info } from './icons/info';
import { ellipse } from './icons/ellipse';
import { flat } from './icons/flat';
import { disjoint } from './icons/disjoint';
import { schiff } from './icons/schiff';
import { abcd } from './icons/abcd';
import { xabcd } from './icons/xabcd';
import { headShoulders } from './icons/headShoulders';
import { impulse } from './icons/impulse';
import { correction } from './icons/correction';
import { cycle } from './icons/cycle';
import { timeZones } from './icons/timeZones';
import { label } from './icons/label';
import { emoji } from './icons/emoji';
import { circle } from './icons/circle';
import { polygon } from './icons/polygon';
import { path } from './icons/path';
import { curve } from './icons/curve';
import { fibChannel } from './icons/fibChannel';
import { fibFan } from './icons/fibFan';
import { fibCircles } from './icons/fibCircles';
import { gannFan } from './icons/gannFan';
import { gannBox } from './icons/gannBox';
import { gannSquare } from './icons/gannSquare';
import { callout } from './icons/callout';
import { comment } from './icons/comment';
import { cursorCross } from './icons/cursorCross';
import { cursorHorizontal } from './icons/cursorHorizontal';
import { cursorVertical } from './icons/cursorVertical';
import { cursorDot } from './icons/cursorDot';
import { cursorArrow } from './icons/cursorArrow';
import { cursorDemonstration } from './icons/cursorDemonstration';
import { cursorMagic } from './icons/cursorMagic';
import { cursorEraser } from './icons/cursorEraser';
import { eye } from './icons/eye';
import { eyeOff } from './icons/eyeOff';
import { lock } from './icons/lock';
import { lockOpen } from './icons/lockOpen';
import { magnet } from './icons/magnet';
import { pencilPlus } from './icons/pencilPlus';
import { star } from './icons/star';
import { starFilled } from './icons/starFilled';
import { trash } from './icons/trash';
import { zoomIn } from './icons/zoomIn';
import { copy } from './icons/copy';
import { settings } from './icons/settings';
import { chevronLeft } from './icons/chevronLeft';
import { chevronRight } from './icons/chevronRight';
import { waveSine } from './icons/waveSine';

export type { IconDefinition, IconNode } from './types';

export const icons = {
  trend,
  ray,
  extended,
  horizontal,
  horizontalRay,
  vertical,
  channel,
  pitchfork,
  fib,
  rectangle,
  long,
  short,
  note,
  measure,
  cross,
  fibExtension,
  triangle,
  priceRange,
  dateRange,
  arrow,
  info,
  ellipse,
  flat,
  disjoint,
  schiff,
  abcd,
  xabcd,
  headShoulders,
  impulse,
  correction,
  cycle,
  timeZones,
  label,
  emoji,
  circle,
  polygon,
  path,
  curve,
  fibChannel,
  fibFan,
  fibCircles,
  gannFan,
  gannBox,
  gannSquare,
  callout,
  comment,
  cursorCross,
  cursorHorizontal,
  cursorVertical,
  cursorDot,
  cursorArrow,
  cursorDemonstration,
  cursorMagic,
  cursorEraser,
  eye,
  eyeOff,
  lock,
  lockOpen,
  magnet,
  pencilPlus,
  star,
  starFilled,
  trash,
  zoomIn,
  copy,
  settings,
  chevronLeft,
  chevronRight,
  waveSine,
} as const;

export type IconName = keyof typeof icons;

export const ICON_STYLE = {
  viewBox: '0 0 24 24',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;
