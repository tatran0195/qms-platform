// @qms/icons — Type-safe icon package for the QMS Platform
// Built on lucide-react (ISC license) for commercial use
//
// Usage:
//   import { DashboardIcon, SearchIcon2 } from '@qms/icons'       // direct imports (tree-shakable)
//   import { DynamicIcon, type IconName } from '@qms/icons'       // dynamic by name
//   import { ICON_REGISTRY } from '@qms/icons/registry'           // full registry map
//   import { QmsDashboard, ICON_SIZES } from '@qms/icons'         // pre-styled QMS icons

// Re-export everything from registry (semantic aliases + dynamic component)
export {
  // Navigation
  DashboardIcon,
  DocumentsIcon,
  ProjectsIcon,
  TasksIcon,
  QualityIcon,
  TrainingIcon,
  KnowledgeIcon,
  AuditIcon,

  // Auth
  LoginIcon,
  LogoutIcon,
  LockIcon,
  UserIcon,
  KeyIcon,

  // Actions
  CreateIcon,
  EditIcon,
  DeleteIcon,
  SaveIcon,
  CancelIcon,
  BackIcon,
  SubmitIcon,
  DownloadIcon,
  UploadIcon,
  SearchIcon2,
  FilterIcon,
  RefreshIcon,
  ViewIcon,
  ApproveIcon,
  RejectIcon,

  // Document-specific
  DocumentUploadIcon,
  DocumentDownloadIcon,
  DocumentCreateIcon,
  DocumentEditIcon,
  DocumentApproveIcon,
  DocumentRejectIcon,
  DocumentSpreadsheetIcon,

  // Status
  AlertIcon,
  WarningIcon,
  SuccessIcon,
  ErrorIcon,
  InfoIcon,
  ClockIcon,
  LoadingIcon,
  BlockedIcon,

  // Quality / CAPA
  BugIcon,
  WrenchIcon,
  ShieldAlertIcon,
  TargetIcon,
  TestIcon,
  TransitionIcon,

  // Task
  ListTodoIcon,
  KanbanIcon,
  CommentIcon,
  TimeIcon,
  DueDateIcon,
  PriorityIcon,

  // Knowledge
  TagIcon,
  BookmarkIcon,
  IdeaIcon,

  // Training
  AwardIcon,
  ChartIcon,
  BadgeCheckIcon,
  RecordIcon,

  // Date / Calendar
  CalendarIcon,

  // UI / Common
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronLeftIcon,
  ChevronUpIcon,
  MoreIcon,
  MoreVerticalIcon,
  ExternalLinkIcon,
  CopyIcon,
  SettingsIcon,
  NotificationIcon,
  GlobeIcon,
  HomeIcon,
  MaximizeIcon,
  MinimizeIcon,
  ZoomInIcon,
  ZoomOutIcon,
  PrintIcon,
  ShareIcon,
  LinkIcon,
  PackageIcon,
  UserCircleIcon,
  UsersIcon,
  ArrowUpRightIcon,
  ArrowDownRightIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  ActivityIcon,
  CircleDotIcon,
  CircleCheckIcon,
  CircleXIcon,
  CircleIcon,

  // Dynamic resolution
  DynamicIcon,
  ICON_REGISTRY,

  // Types
  type IconName,
  type LucideIcon,
  type LucideProps,
} from './registry.js';

// QMS-specific styled icons and utilities
export {
  QmsDashboard,
  QmsDocument,
  QmsWarning,
  QmsTransition,
  QmsApproved,
  withQmsDefaults,
  ICON_SIZES,
  type QmsIconProps,
  type IconSize,
} from './qms-icons.js';
