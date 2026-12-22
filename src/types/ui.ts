export interface TableColumn<T> {
  key: string
  header: string
  width?: string
  align?: 'left' | 'center' | 'right'
  render?: (value: unknown, row: T) => React.ReactNode
  sortable?: boolean
  filterable?: boolean
}

export interface TableProps<T> {
  columns: TableColumn<T>[]
  data: T[]
  keyField: string
  onRowClick?: (row: T) => void
  selection?: {
    selected: string[]
    onChange: (selected: string[]) => void
  }
  pagination?: {
    page: number
    pageSize: number
    total: number
    onPageChange: (page: number) => void
    onPageSizeChange: (pageSize: number) => void
  }
  sorting?: {
    column: string
    direction: 'asc' | 'desc'
    onSort: (column: string) => void
  }
  loading?: boolean
  emptyMessage?: string
  className?: string
}

export interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  description?: string
  children: React.ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full'
  showCloseButton?: boolean
}

export interface ConfirmDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  variant?: 'default' | 'destructive'
  loading?: boolean
}

export interface ToastProps {
  id: string
  type: 'success' | 'error' | 'warning' | 'info'
  title: string
  message?: string
  duration?: number
  onClose: (id: string) => void
}

export interface BreadcrumbItem {
  label: string
  href?: string
  icon?: string
}

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
  icon?: string
}

export interface FormFieldProps {
  label: string
  error?: string
  hint?: string
  required?: boolean
  children: React.ReactNode
}

export interface PageHeaderProps {
  title: string
  description?: string
  actions?: React.ReactNode
  breadcrumbs?: BreadcrumbItem[]
}

export interface StatCardProps {
  title: string
  value: string | number
  change?: {
    value: number
    label: string
    trend: 'up' | 'down' | 'neutral'
  }
  icon?: string
  color?: 'primary' | 'success' | 'warning' | 'danger' | 'info'
  loading?: boolean
}

export interface DataTableToolbarProps {
  search?: {
    value: string
    onChange: (value: string) => void
    placeholder?: string
  }
  filters?: Array<{
    key: string
    label: string
    options: SelectOption[]
    value: string
    onChange: (value: string) => void
  }>
  actions?: React.ReactNode
  showColumnPicker?: boolean
  columns?: Array<{ key: string; label: string; visible: boolean }>
  onColumnToggle?: (key: string) => void
}

export interface ChartConfig {
  type: 'line' | 'bar' | 'area' | 'pie' | 'donut'
  data: ChartDataPoint[]
  xKey: string
  yKeys: string[]
  colors?: string[]
  height?: number
  showLegend?: boolean
  showTooltip?: boolean
  showGrid?: boolean
}

export interface ChartDataPoint {
  [key: string]: string | number | Date
}

export interface PaginationProps {
  currentPage: number
  totalPages: number
  pageSize: number
  totalItems: number
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
  pageSizeOptions?: number[]
}

export interface LoadingState {
  isLoading: boolean
  message?: string
}

export interface EmptyStateProps {
  icon?: string
  title: string
  description?: string
  action?: {
    label: string
    onClick: () => void
  }
}

export interface SidebarProps {
  isOpen: boolean
  onClose: () => void
  items: NavItem[]
  activeItem?: string
  onItemClick: (key: string) => void
  collapsed?: boolean
  onToggleCollapse?: () => void
  user?: {
    name: string
    email: string
    role: string
    avatarUrl?: string
  }
}

export interface NavItem {
  key: string
  label: string
  icon: string
  href?: string
  children?: NavItem[]
  badge?: string | number
  permission?: string
}

export interface TopBarProps {
  user: {
    name: string
    email: string
    role: string
    avatarUrl?: string
  }
  onMenuClick: () => void
  onProfileClick: () => void
  onLogout: () => void
  notifications?: {
    count: number
    items: NotificationItem[]
    onClick: (id: string) => void
    onMarkAllRead: () => void
  }
}

export interface NotificationItem {
  id: string
  title: string
  message: string
  type: 'info' | 'warning' | 'success' | 'error'
  time: string
  read: boolean
  link?: string
}

export interface UserMenuProps {
  user: {
    name: string
    email: string
    role: string
    avatarUrl?: string
  }
  onProfileClick: () => void
  onSettingsClick: () => void
  onLogout: () => void
}

export interface FormSectionProps {
  title: string
  description?: string
  children: React.ReactNode
  className?: string
}

export interface ActionButtonProps {
  children: React.ReactNode
  onClick: () => void
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive'
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
  loading?: boolean
  icon?: string
  iconPosition?: 'left' | 'right'
  fullWidth?: boolean
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
  icon?: string
  iconPosition?: 'left' | 'right'
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  error?: string
  hint?: string
  options: SelectOption[]
  placeholder?: string
}

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
  hint?: string
}

export interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string
  description?: string
}

export interface RadioGroupProps {
  label?: string
  error?: string
  options: SelectOption[]
  value: string
  onChange: (value: string) => void
  direction?: 'horizontal' | 'vertical'
}

export interface DatePickerProps {
  label?: string
  error?: string
  hint?: string
  value?: Date
  onChange: (date: Date | undefined) => void
  placeholder?: string
  disabled?: boolean
  minDate?: Date
  maxDate?: Date
}

export interface FileUploadProps {
  label?: string
  error?: string
  hint?: string
  accept?: string
  multiple?: boolean
  maxSize?: number
  onFilesChange: (files: File[]) => void
  value?: File[]
}

export interface TabsProps {
  tabs: Array<{
    key: string
    label: string
    icon?: string
    disabled?: boolean
  }>
  activeTab: string
  onChange: (key: string) => void
  className?: string
}

export interface BadgeProps {
  children: React.ReactNode
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'outline'
  size?: 'sm' | 'md' | 'lg'
  dot?: boolean
}

export interface AvatarProps {
  src?: string
  alt?: string
  fallback?: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  shape?: 'circle' | 'square'
}

export interface TooltipProps {
  content: React.ReactNode
  children: React.ReactElement
  position?: 'top' | 'bottom' | 'left' | 'right'
  delay?: number
}

export interface DropdownMenuProps {
  trigger: React.ReactNode
  items: DropdownMenuItem[]
  align?: 'start' | 'end'
  side?: 'top' | 'bottom' | 'left' | 'right'
}

export interface DropdownMenuItem {
  key: string
  label: string
  icon?: string
  onClick?: () => void
  disabled?: boolean
  variant?: 'default' | 'destructive'
  shortcut?: string
  dividerAfter?: boolean
}

export interface AccordionProps {
  items: AccordionItem[]
  type?: 'single' | 'multiple'
  defaultOpen?: string[]
  onChange?: (openKeys: string[]) => void
}

export interface AccordionItem {
  key: string
  title: string
  content: React.ReactNode
  icon?: string
  disabled?: boolean
}

export interface ProgressProps {
  value: number
  max?: number
  showLabel?: boolean
  variant?: 'default' | 'success' | 'warning' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

export interface SkeletonProps {
  variant?: 'text' | 'circular' | 'rectangular'
  width?: string | number
  height?: string | number
  className?: string
}