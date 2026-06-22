// Shared nuqs parser configurations for URL search params
// These parsers provide type-safe URL state management with sensible defaults
import {
  parseAsInteger,
  parseAsString,
  parseAsStringEnum,
  createParser,
} from 'nuqs';

// ─── Pagination ─────────────────────────────────────────────────────
export const pageParser = parseAsInteger.withDefault(1);
export const pageSizeParser = parseAsInteger.withDefault(20);

// ─── Generic filter parsers ─────────────────────────────────────────
export const statusFilterParser = parseAsString.withDefault('');
export const typeFilterParser = parseAsString.withDefault('');
export const searchParser = parseAsString.withDefault('');

// ─── Task-specific ──────────────────────────────────────────────────
export const taskViewParser = parseAsStringEnum(['kanban', 'list'] as const).withDefault('kanban');

// ─── Training tab ───────────────────────────────────────────────────
export const trainingTabParser = parseAsStringEnum(['programs', 'records', 'competencies'] as const).withDefault('programs');

// ─── Quality tab ────────────────────────────────────────────────────
export const qualityTabParser = parseAsStringEnum(['capas', 'ncrs'] as const).withDefault('capas');

// ─── Sort direction ─────────────────────────────────────────────────
export const sortDirParser = parseAsStringEnum(['asc', 'desc'] as const).withDefault('asc');

// ─── Helpers ────────────────────────────────────────────────────────

/**
 * Build a page-level useQueryStates config for a standard list page.
 * Every filtered list gets `page` + `status` for free.
 */
export const listPageParams = {
  page: pageParser,
  status: statusFilterParser,
} as const;

/**
 * Resets page to 1 when any filter changes.
 * Use in setFilters calls: setFilters({ status: 'active' }, { startTransition })
 */
export const RESET_PAGE = { page: 1 } as const;
