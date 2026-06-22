// @qms/icons — QMS-specific composite icon components
// These compose lucide primitives into domain-specific icons
// that represent ISO 9001 / quality management concepts.

import { type LucideProps } from 'lucide-react';
import {
  ShieldCheck,
  FileCheck,
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  type LucideIcon,
} from 'lucide-react';

// ─── QmsIcon Base Wrapper ───────────────────────────────────────────
// Applies consistent defaults (size, strokeWidth) to all QMS icons

export interface QmsIconProps extends Omit<LucideProps, 'ref'> {
  /** Icon size in px — default 20 (matches Mantine default icon size) */
  size?: number | string;
}

const DEFAULT_SIZE = 20;
const DEFAULT_STROKE_WIDTH = 1.8;

export function withQmsDefaults(Icon: LucideIcon) {
  function QmsWrappedIcon({ size = DEFAULT_SIZE, strokeWidth = DEFAULT_STROKE_WIDTH, ...rest }: QmsIconProps) {
    return <Icon size={size} strokeWidth={strokeWidth} {...rest} />;
  }
  QmsWrappedIcon.displayName = `Qms${Icon.displayName || Icon.name}`;
  return QmsWrappedIcon;
}

// ─── Pre-wrapped common icons with QMS defaults ─────────────────────
// These are the most frequently used icons, pre-configured for QMS styling.
// Import directly for best tree-shaking: import { QmsDashboard } from '@qms/icons'

export const QmsDashboard = withQmsDefaults(ShieldCheck);
export const QmsDocument = withQmsDefaults(FileCheck);
export const QmsWarning = withQmsDefaults(AlertTriangle);
export const QmsTransition = withQmsDefaults(ArrowRightLeft);
export const QmsApproved = withQmsDefaults(CheckCircle2);

// ─── Icon Size Presets ──────────────────────────────────────────────
// Consistent sizes matching Mantine component sizes

export const ICON_SIZES = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 28,
} as const;

export type IconSize = keyof typeof ICON_SIZES;
