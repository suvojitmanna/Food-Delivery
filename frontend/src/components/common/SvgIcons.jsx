import React from "react";

/**
 * Common SVG Icon wrapper component
 */
const BaseSvg = ({
  size = 20,
  color = "currentColor",
  strokeWidth = 2,
  fill = "none",
  viewBox = "0 0 24 24",
  className = "",
  children,
  ...props
}) => (
  <svg
    width={size}
    height={size}
    viewBox={viewBox}
    fill={fill}
    stroke={color}
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`inline-block shrink-0 align-middle ${className}`}
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    {children}
  </svg>
);

// ==========================================
// 1. NAVIGATION & ARROWS
// ==========================================

export const ChevronDownIcon = ({ strokeWidth = 2.5, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
  </BaseSvg>
);

export const ChevronUpIcon = ({ strokeWidth = 2.5, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M4.5 15.75l7.5-7.5 7.5 7.5" />
  </BaseSvg>
);

export const ChevronLeftIcon = ({ strokeWidth = 2.5, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M15.75 19.5L8.25 12l7.5-7.5" />
  </BaseSvg>
);

export const ChevronRightIcon = ({ strokeWidth = 2.5, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M8.25 4.5l7.5 7.5-7.5 7.5" />
  </BaseSvg>
);

export const ArrowLeftIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <line x1="19" y1="12" x2="5" y2="12" />
    <polyline points="12 19 5 12 12 5" />
  </BaseSvg>
);

export const ArrowRightIcon = ({ strokeWidth = 2.5, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
  </BaseSvg>
);

// ==========================================
// 2. ACTIONS & UTILITIES
// ==========================================

export const PlusIcon = ({ strokeWidth = 2.5, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M12 4.5v15m7.5-7.5h-15" />
  </BaseSvg>
);

export const MinusIcon = ({ strokeWidth = 2.5, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <line x1="5" y1="12" x2="19" y2="12" />
  </BaseSvg>
);

export const CloseIcon = ({ strokeWidth = 2.5, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </BaseSvg>
);
export const XIcon = CloseIcon;

export const CheckIcon = ({ strokeWidth = 2.5, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <polyline points="20 6 9 17 4 12" />
  </BaseSvg>
);

export const CheckCircleIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <polyline points="22 4 12 14.01 9 11.01" />
  </BaseSvg>
);

export const SearchIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </BaseSvg>
);

export const SortIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M3 6h18M6 12h12M10 18h4" />
  </BaseSvg>
);

export const SortAltIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M7 16V4m0 0L3 8m4-4l4 4m6 4v12m0 0l4-4m-4 4l-4-4" />
  </BaseSvg>
);

export const FilterIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
  </BaseSvg>
);

export const EditIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </BaseSvg>
);
export const PencilIcon = EditIcon;

export const TrashIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    <line x1="10" y1="11" x2="10" y2="17" />
    <line x1="14" y1="11" x2="14" y2="17" />
  </BaseSvg>
);

export const RefreshIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <polyline points="23 4 23 10 17 10" />
    <polyline points="1 20 1 14 7 14" />
    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
  </BaseSvg>
);

export const ShareIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
  </BaseSvg>
);

export const SpinnerIcon = ({ size = 20, className = "", ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`animate-spin ${className}`}
    {...props}
  >
    <circle
      className="opacity-25"
      cx="12"
      cy="12"
      r="10"
      stroke="currentColor"
      strokeWidth="4"
    />
    <path
      className="opacity-75"
      fill="currentColor"
      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
    />
  </svg>
);

// ==========================================
// 3. FOOD, RESTAURANT & CART
// ==========================================

export const ShoppingBagIcon = ({ strokeWidth = 2.2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
    <line x1="3" y1="6" x2="21" y2="6" />
    <path d="M16 10a4 4 0 0 1-8 0" />
  </BaseSvg>
);
export const CartIcon = ShoppingBagIcon;

export const ShoppingBasketIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <polyline points="3 6 7 6 10 18 19 18 21 8 6 8" />
    <circle cx="10" cy="21" r="1" />
    <circle cx="19" cy="21" r="1" />
  </BaseSvg>
);

export const StoreIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </BaseSvg>
);
export const RestaurantIcon = StoreIcon;

export const StorefrontIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M2 3h20v4a4 4 0 0 1-4 4 4 4 0 0 1-4-4 4 4 0 0 1-4 4 4 4 0 0 1-4-4 4 4 0 0 1-4 4V3z" />
    <path d="M4 11v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9" />
    <path d="M9 21v-6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v6" />
  </BaseSvg>
);

export const UtensilsIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M18 2v20M21 2v6a3 3 0 0 1-3 3M18 11V2M3 2v7a4 4 0 0 0 4 4v9M3 2h8M7 2v11" />
  </BaseSvg>
);

export const TagIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
    <line x1="7" y1="7" x2="7.01" y2="7" />
  </BaseSvg>
);
export const CouponIcon = TagIcon;

export const StarIcon = ({ fill = "currentColor", strokeWidth = 1, ...props }) => (
  <BaseSvg fill={fill} strokeWidth={strokeWidth} {...props}>
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </BaseSvg>
);

export const HeartIcon = ({ fill = "none", strokeWidth = 2, ...props }) => (
  <BaseSvg fill={fill} strokeWidth={strokeWidth} {...props}>
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
  </BaseSvg>
);

export const VegBadgeIcon = ({ size = 16, className = "" }) => (
  <div
    style={{ width: size, height: size }}
    className={`inline-flex items-center justify-center rounded-[3px] border border-emerald-600 p-[2px] bg-white dark:bg-zinc-900 ${className}`}
  >
    <div className="w-full h-full rounded-full bg-emerald-600" />
  </div>
);

export const NonVegBadgeIcon = ({ size = 16, className = "" }) => (
  <div
    style={{ width: size, height: size }}
    className={`inline-flex items-center justify-center rounded-[3px] border border-rose-600 p-[2px] bg-white dark:bg-zinc-900 ${className}`}
  >
    <div className="w-full h-full rounded-full bg-rose-600" />
  </div>
);

// ==========================================
// 4. DELIVERY & LOCATION
// ==========================================

export const MapPinIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
    <circle cx="12" cy="10" r="3" />
  </BaseSvg>
);
export const LocationIcon = MapPinIcon;

export const NavigationIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <polygon points="3 11 22 2 13 21 11 13 3 11" />
  </BaseSvg>
);

export const CrosshairIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <circle cx="12" cy="12" r="10" />
    <line x1="22" y1="12" x2="18" y2="12" />
    <line x1="6" y1="12" x2="2" y2="12" />
    <line x1="12" y1="6" x2="12" y2="2" />
    <line x1="12" y1="22" x2="12" y2="18" />
  </BaseSvg>
);

export const DeliveryMotorcycleIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <circle cx="5.5" cy="17.5" r="3.5" />
    <circle cx="18.5" cy="17.5" r="3.5" />
    <path d="M15 6h-4l-3 6h7l2-4h3" />
    <path d="M9 17.5l2-5.5" />
    <circle cx="13" cy="5" r="1.5" />
  </BaseSvg>
);
export const BikeIcon = DeliveryMotorcycleIcon;

export const ClockIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </BaseSvg>
);

export const CalendarIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </BaseSvg>
);

// ==========================================
// 5. ACCOUNT, FINANCIAL & THEME
// ==========================================

export const WalletIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M20 7h-4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z" />
    <path d="M16 12h4" />
    <path d="M4 18V6a2 2 0 0 1 2-2h10v3H6a1 1 0 0 0-1 1v10" />
  </BaseSvg>
);
export const EarningsIcon = WalletIcon;

export const ReceiptIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1-2-1z" />
    <line x1="8" y1="8" x2="16" y2="8" />
    <line x1="8" y1="12" x2="16" y2="12" />
    <line x1="8" y1="16" x2="13" y2="16" />
  </BaseSvg>
);

export const UserIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </BaseSvg>
);

export const SunIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <circle cx="12" cy="12" r="5" />
    <line x1="12" y1="1" x2="12" y2="3" />
    <line x1="12" y1="21" x2="12" y2="23" />
    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
    <line x1="1" y1="12" x2="3" y2="12" />
    <line x1="21" y1="12" x2="23" y2="12" />
    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
  </BaseSvg>
);

export const MoonIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </BaseSvg>
);

export const AlertCircleIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </BaseSvg>
);

export const ZapIcon = ({ strokeWidth = 2, ...props }) => (
  <BaseSvg strokeWidth={strokeWidth} {...props}>
    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
  </BaseSvg>
);

// ==========================================
// 6. SPECIAL SVGS & PATTERNS
// ==========================================

export const SavingsWavePattern = ({ className = "w-full h-2 fill-[#1d4ed8]" }) => (
  <svg
    viewBox="0 0 400 10"
    className={className}
    preserveAspectRatio="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M0,10 L0,5 Q10,0 20,5 T40,5 T60,5 T80,5 T100,5 T120,5 T140,5 T160,5 T180,5 T200,5 T220,5 T240,5 T260,5 T280,5 T300,5 T320,5 T340,5 T360,5 T380,5 T400,5 L400,10 Z" />
  </svg>
);

// ==========================================
// 7. REGISTRY & MAP FOR DYNAMIC LOOKUPS
// ==========================================

export const ICONS = {
  // Navigation
  chevronDown: ChevronDownIcon,
  chevronUp: ChevronUpIcon,
  chevronLeft: ChevronLeftIcon,
  chevronRight: ChevronRightIcon,
  arrowLeft: ArrowLeftIcon,
  arrowRight: ArrowRightIcon,

  // Actions
  plus: PlusIcon,
  minus: MinusIcon,
  close: CloseIcon,
  check: CheckIcon,
  checkCircle: CheckCircleIcon,
  search: SearchIcon,
  sort: SortIcon,
  sortAlt: SortAltIcon,
  filter: FilterIcon,
  edit: EditIcon,
  trash: TrashIcon,
  refresh: RefreshIcon,
  share: ShareIcon,
  spinner: SpinnerIcon,

  // Food & Restaurant
  shoppingBag: ShoppingBagIcon,
  shoppingBasket: ShoppingBasketIcon,
  store: StoreIcon,
  storefront: StorefrontIcon,
  utensils: UtensilsIcon,
  tag: TagIcon,
  star: StarIcon,
  heart: HeartIcon,
  vegBadge: VegBadgeIcon,
  nonVegBadge: NonVegBadgeIcon,

  // Delivery & Location
  mapPin: MapPinIcon,
  navigation: NavigationIcon,
  crosshair: CrosshairIcon,
  deliveryMotorcycle: DeliveryMotorcycleIcon,
  clock: ClockIcon,
  calendar: CalendarIcon,

  // Account & Extras
  wallet: WalletIcon,
  receipt: ReceiptIcon,
  user: UserIcon,
  sun: SunIcon,
  moon: MoonIcon,
  alertCircle: AlertCircleIcon,
  zap: ZapIcon,
  savingsWave: SavingsWavePattern,
};

/**
 * Dynamic Icon Component:
 * Usage: <SvgIcon name="plus" size={24} color="#ff4d2d" />
 */
export const SvgIcon = ({ name, ...props }) => {
  const IconComponent = ICONS[name];
  if (!IconComponent) return null;
  return <IconComponent {...props} />;
};

export default SvgIcon;
