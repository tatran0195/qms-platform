// @qms/icons — Type-safe icon registry
// Maps semantic icon names to lucide-react components.
// All icons are tree-shakable: import { DashboardIcon } from '@qms/icons'
// For dynamic lookup: import { ICON_REGISTRY, type IconName } from '@qms/icons/registry'

import {
  // Navigation / Layout
  LayoutDashboard,
  FileText,
  FolderKanban,
  CheckSquare,
  ShieldCheck,
  GraduationCap,
  BookOpen,
  ClipboardList,

  // Auth
  LogIn,
  LogOut,
  Lock,
  User,
  KeyRound,

  // Document actions
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  ArrowLeft,
  Send,
  Download,
  Upload,
  Search,
  Filter,
  RefreshCw,
  Eye,
  FileUp,
  FileDown,
  FilePlus,
  FileEdit,
  FileCheck,
  FileX,
  FileSpreadsheet,

  // Status
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Info,
  Clock,
  Loader2,
  Ban,

  // Quality / CAPA
  Bug,
  Wrench,
  ShieldAlert,
  Target,
  FlaskConical,
  ArrowRightLeft,

  // Task
  ListTodo,
  Kanban,
  MessageSquare,
  Timer,
  CalendarClock,
  Flag,

  // Knowledge
  Tag,
  BookMarked,
  Lightbulb,

  // Training
  Award,
  BarChart3,
  BadgeCheck,
  ClipboardCheck,

  // Common / Date
  Calendar,

  // Common
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  ChevronUp,
  MoreHorizontal,
  MoreVertical,
  ExternalLink,
  Copy,
  Settings,
  Bell,
  Globe,
  Home,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  Printer,
  Share2,
  Link,
  Package,
  UserCircle,
  Users,
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  TrendingDown,
  Activity,
  CircleDot,
  CircleCheck,
  CircleX,
  Circle,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react';

// ─── Re-export lucide types for consumers ───────────────────────────
export type { LucideIcon, LucideProps } from 'lucide-react';

// ─── Semantic Icon Aliases ──────────────────────────────────────────
// Each icon has a semantic name that maps to its domain meaning.
// This decouples the UI from the icon library and makes bulk swaps trivial.

// Navigation icons (sidebar)
export const DashboardIcon = LayoutDashboard;
export const DocumentsIcon = FileText;
export const ProjectsIcon = FolderKanban;
export const TasksIcon = CheckSquare;
export const QualityIcon = ShieldCheck;
export const TrainingIcon = GraduationCap;
export const KnowledgeIcon = BookOpen;
export const AuditIcon = ClipboardList;

// Auth icons
export const LoginIcon = LogIn;
export const LogoutIcon = LogOut;
export const LockIcon = Lock;
export const UserIcon = User;
export const KeyIcon = KeyRound;

// Action icons
export const CreateIcon = Plus;
export const EditIcon = Pencil;
export const DeleteIcon = Trash2;
export const SaveIcon = Save;
export const CancelIcon = X;
export const BackIcon = ArrowLeft;
export const SubmitIcon = Send;
export const DownloadIcon = Download;
export const UploadIcon = Upload;
export const SearchIcon2 = Search;
export const FilterIcon = Filter;
export const RefreshIcon = RefreshCw;
export const ViewIcon = Eye;
export const ApproveIcon = CheckCircle2;
export const RejectIcon = XCircle;

// Document-specific
export const DocumentUploadIcon = FileUp;
export const DocumentDownloadIcon = FileDown;
export const DocumentCreateIcon = FilePlus;
export const DocumentEditIcon = FileEdit;
export const DocumentApproveIcon = FileCheck;
export const DocumentRejectIcon = FileX;
export const DocumentSpreadsheetIcon = FileSpreadsheet;

// Status icons
export const AlertIcon = AlertCircle;
export const WarningIcon = AlertTriangle;
export const SuccessIcon = CheckCircle2;
export const ErrorIcon = XCircle;
export const InfoIcon = Info;
export const ClockIcon = Clock;
export const LoadingIcon = Loader2;
export const BlockedIcon = Ban;

// Quality / CAPA icons
export const BugIcon = Bug;
export const WrenchIcon = Wrench;
export const ShieldAlertIcon = ShieldAlert;
export const TargetIcon = Target;
export const TestIcon = FlaskConical;
export const TransitionIcon = ArrowRightLeft;

// Task icons
export const ListTodoIcon = ListTodo;
export const KanbanIcon = Kanban;
export const CommentIcon = MessageSquare;
export const TimeIcon = Timer;
export const DueDateIcon = CalendarClock;
export const PriorityIcon = Flag;

// Knowledge icons
export const TagIcon = Tag;
export const BookmarkIcon = BookMarked;
export const IdeaIcon = Lightbulb;

// Training icons
export const AwardIcon = Award;
export const ChartIcon = BarChart3;
export const BadgeCheckIcon = BadgeCheck;
export const RecordIcon = ClipboardCheck;

// Date/Calendar icons
export const CalendarIcon = Calendar;

// UI / Common
export const ChevronDownIcon = ChevronDown;
export const ChevronRightIcon = ChevronRight;
export const ChevronLeftIcon = ChevronLeft;
export const ChevronUpIcon = ChevronUp;
export const MoreIcon = MoreHorizontal;
export const MoreVerticalIcon = MoreVertical;
export const ExternalLinkIcon = ExternalLink;
export const CopyIcon = Copy;
export const SettingsIcon = Settings;
export const NotificationIcon = Bell;
export const GlobeIcon = Globe;
export const HomeIcon = Home;
export const MaximizeIcon = Maximize2;
export const MinimizeIcon = Minimize2;
export const ZoomInIcon = ZoomIn;
export const ZoomOutIcon = ZoomOut;
export const PrintIcon = Printer;
export const ShareIcon = Share2;
export const LinkIcon = Link;
export const PackageIcon = Package;
export const UserCircleIcon = UserCircle;
export const UsersIcon = Users;
export const ArrowUpRightIcon = ArrowUpRight;
export const ArrowDownRightIcon = ArrowDownRight;
export const TrendingUpIcon = TrendingUp;
export const TrendingDownIcon = TrendingDown;
export const ActivityIcon = Activity;
export const CircleDotIcon = CircleDot;
export const CircleCheckIcon = CircleCheck;
export const CircleXIcon = CircleX;
export const CircleIcon = Circle;

// ─── Type-Safe Icon Registry ────────────────────────────────────────
// For dynamic icon resolution (e.g., sidebar config, table cell renderers)
// Usage: const Icon = ICON_REGISTRY['dashboard']; // fully typed

export const ICON_REGISTRY = {
  // Navigation
  dashboard: LayoutDashboard,
  documents: FileText,
  projects: FolderKanban,
  tasks: CheckSquare,
  quality: ShieldCheck,
  training: GraduationCap,
  knowledge: BookOpen,
  audit: ClipboardList,

  // Auth
  login: LogIn,
  logout: LogOut,
  lock: Lock,
  user: User,
  key: KeyRound,

  // Actions
  create: Plus,
  edit: Pencil,
  delete: Trash2,
  save: Save,
  cancel: X,
  back: ArrowLeft,
  submit: Send,
  download: Download,
  upload: Upload,
  search: Search,
  filter: Filter,
  refresh: RefreshCw,
  view: Eye,
  approve: CheckCircle2,
  reject: XCircle,

  // Document
  documentUpload: FileUp,
  documentDownload: FileDown,
  documentCreate: FilePlus,
  documentEdit: FileEdit,
  documentApprove: FileCheck,
  documentReject: FileX,

  // Status
  alert: AlertCircle,
  warning: AlertTriangle,
  success: CheckCircle2,
  error: XCircle,
  info: Info,
  clock: Clock,
  loading: Loader2,
  blocked: Ban,

  // Quality
  bug: Bug,
  wrench: Wrench,
  shieldAlert: ShieldAlert,
  target: Target,
  test: FlaskConical,
  transition: ArrowRightLeft,

  // Task
  listTodo: ListTodo,
  kanban: Kanban,
  comment: MessageSquare,
  time: Timer,
  dueDate: CalendarClock,
  priority: Flag,

  // Knowledge
  tag: Tag,
  bookmark: BookMarked,
  idea: Lightbulb,

  // Training
  award: Award,
  chart: BarChart3,
  badgeCheck: BadgeCheck,
  record: ClipboardCheck,

  // Date
  calendar: Calendar,

  // UI
  chevronDown: ChevronDown,
  chevronRight: ChevronRight,
  chevronLeft: ChevronLeft,
  chevronUp: ChevronUp,
  more: MoreHorizontal,
  moreVertical: MoreVertical,
  externalLink: ExternalLink,
  copy: Copy,
  settings: Settings,
  notification: Bell,
  globe: Globe,
  home: Home,
  print: Printer,
  share: Share2,
  link: Link,
  package: Package,
  userCircle: UserCircle,
  users: Users,
  trendingUp: TrendingUp,
  trendingDown: TrendingDown,
  activity: Activity,
} as const satisfies Record<string, LucideIcon>;

// ─── Type-Safe Icon Name ────────────────────────────────────────────
export type IconName = keyof typeof ICON_REGISTRY;

// ─── Dynamic Icon Component ─────────────────────────────────────────
// Renders an icon by its registry name. Type-safe — only valid IconNames compile.
interface DynamicIconProps extends Omit<LucideProps, 'ref'> {
  name: IconName;
}

export function DynamicIcon({ name, ...props }: DynamicIconProps) {
  const IconComponent = ICON_REGISTRY[name];
  return <IconComponent {...props} />;
}
