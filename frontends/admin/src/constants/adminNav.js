import {
  FiTrendingUp,
  FiShoppingBag,
  FiUsers,
  FiTag,
  FiShield,
  FiLayers,
  FiUser,
  FiTruck,
  FiNavigation,
} from "react-icons/fi";
import {
  MdStorefront,
  MdOutlineDeliveryDining,
  MdOutlineAccountBalanceWallet,
} from "react-icons/md";
import { FaUtensils, FaCrown } from "react-icons/fa6";

export const ADMIN_NAV_SECTIONS = [
  {
    group: "Platform Operations",
    items: [
      {
        id: "overview",
        label: "Executive Overview",
        shortLabel: "Overview",
        description: "Live KPIs & platform pulse",
        icon: FiTrendingUp,
      },
      {
        id: "orders",
        label: "All Platform Orders",
        shortLabel: "Orders",
        description: "Track & override live orders",
        icon: FiShoppingBag,
        countKey: "activeOrders",
        countTone: "rose",
      },
      {
        id: "shops",
        label: "Restaurants & Shops",
        shortLabel: "Restaurants",
        description: "Approvals, KYC & outlets",
        icon: MdStorefront,
        countKey: "totalShops",
        pendingKey: "pendingVerificationShops",
      },
      {
        id: "delivery",
        label: "Delivery Partners",
        shortLabel: "Fleet",
        description: "Approvals, KYC, fleet & duty",
        icon: MdOutlineDeliveryDining,
        countKey: "totalDeliveryBoys",
        pendingKey: "pendingVerificationDeliveryBoys",
      },
      {
        id: "menu",
        label: "Food Dishes & Menus",
        shortLabel: "Menus",
        description: "Catalog & stock controls",
        icon: FaUtensils,
        countKey: "totalMenuItems",
      },
    ],
  },
  {
    group: "Growth & Users",
    items: [
      {
        id: "users",
        label: "Users & Roles",
        shortLabel: "Users",
        description: "Customers, owners & access",
        icon: FiUsers,
        countKey: "totalUsers",
      },
      {
        id: "coupons",
        label: "Coupons & Offers",
        shortLabel: "Coupons",
        description: "Promo codes & campaigns",
        icon: FiTag,
      },
      {
        id: "gold",
        label: "Vingo Gold Membership",
        shortLabel: "Gold",
        description: "Plans, MOV, radius & subscribers",
        icon: FaCrown,
        badgeText: "VIP",
      },
    ],
  },
  {
    group: "Finance",
    items: [
      {
        id: "treasury",
        label: "Platform Treasury",
        shortLabel: "Treasury",
        description: "GMV, commission & payouts",
        icon: MdOutlineAccountBalanceWallet,
        route: "/vingo-earnings",
        badgeText: "Finance",
      },
    ],
  },
];

export const getAdminNavItemById = (id) => {
  for (const section of ADMIN_NAV_SECTIONS) {
    const found = section.items.find((item) => item.id === id);
    if (found) return found;
  }
  return ADMIN_NAV_SECTIONS[0].items[0];
};

export const SHOP_INSPECT_NAV_SECTIONS = [
  {
    group: "Inspect A–Z",
    items: [
      {
        id: "overview",
        label: "Overview & Contact",
        shortLabel: "Overview",
        description: "KPIs, outlet profile & owner contact",
        icon: MdStorefront,
      },
      {
        id: "menu",
        label: "All Menu",
        shortLabel: "All Menu",
        description: "Dishes, pricing & stock controls",
        icon: FaUtensils,
        countKey: "menuCount",
      },
      {
        id: "kyc",
        label: "Bank & KYC Docs",
        shortLabel: "Bank & KYC",
        description: "Payout account, FSSAI, PAN & GST",
        icon: FiShield,
      },
      {
        id: "orders",
        label: "Orders",
        shortLabel: "Orders",
        description: "Outlet order history & status overrides",
        icon: FiShoppingBag,
        countKey: "ordersCount",
        countTone: "rose",
      },
    ],
  },
  {
    group: "Owner Portfolio",
    items: [
      {
        id: "shops",
        label: "Owner Shops",
        shortLabel: "Owner Shops",
        description: "All outlets owned by this partner",
        icon: FiLayers,
        countKey: "ownerShopsCount",
      },
    ],
  },
];

export const VALID_INSPECT_TABS = new Set([
  "overview",
  "menu",
  "kyc",
  "orders",
  "shops",
]);

export const getShopInspectNavItemById = (id) => {
  for (const section of SHOP_INSPECT_NAV_SECTIONS) {
    const found = section.items.find((item) => item.id === id);
    if (found) return found;
  }
  return SHOP_INSPECT_NAV_SECTIONS[0].items[0];
};

export const DELIVERY_INSPECT_NAV_SECTIONS = [
  {
    group: "Rider A–Z",
    items: [
      {
        id: "overview",
        label: "Overview & Profile",
        shortLabel: "Overview",
        description: "KPIs, personal info, zone & emergency contact",
        icon: FiUser,
      },
      {
        id: "vehicle",
        label: "Vehicle & Shifts",
        shortLabel: "Vehicle & Shift",
        description: "Bike/EV/Cycle, RC, DL, shift & live GPS",
        icon: FiTruck,
      },
      {
        id: "kyc",
        label: "KYC & Bank Payout",
        shortLabel: "KYC & Bank",
        description: "Aadhaar, PAN, DL, RC & payout account",
        icon: FiShield,
      },
      {
        id: "deliveries",
        label: "Delivery Trips",
        shortLabel: "Trips",
        description: "Completed & active delivery trip history",
        icon: FiNavigation,
        countKey: "tripsCount",
        countTone: "rose",
      },
    ],
  },
];

export const VALID_DELIVERY_INSPECT_TABS = new Set([
  "overview",
  "vehicle",
  "kyc",
  "deliveries",
]);

export const getDeliveryInspectNavItemById = (id) => {
  for (const section of DELIVERY_INSPECT_NAV_SECTIONS) {
    const found = section.items.find((item) => item.id === id);
    if (found) return found;
  }
  return DELIVERY_INSPECT_NAV_SECTIONS[0].items[0];
};
