export const VINGO_STEPS = [
  {
    id: 1,
    key: "info",
    title: "Restaurant Information",
    subtitle: "Outlet name, address, map pin & contact",
  },
  {
    id: 2,
    key: "menu",
    title: "Menu & Operational Details",
    subtitle: "Service type, cuisines, hours & photos",
  },
  {
    id: 3,
    key: "documents",
    title: "Restaurant Documents",
    subtitle: "FSSAI, PAN, GST & bank payout details",
  },
  {
    id: 4,
    key: "contract",
    title: "Partner Contract",
    subtitle: "Review terms & activate outlet",
  },
];

export const SERVICE_TYPES = [
  {
    id: "both",
    title: "Delivery & Dining",
    subtitle: "Accept online delivery orders and list dine-in details",
    badge: "Most Popular",
  },
  {
    id: "delivery",
    title: "Food Delivery Only",
    subtitle: "Ideal for delivery-first kitchens and cloud kitchens",
    badge: "Cloud Kitchen",
  },
  {
    id: "dining",
    title: "Dining-out Only",
    subtitle: "Showcase menu, timings, and restaurant profile for diners",
    badge: "Dine-in",
  },
];

export const CUISINE_OPTIONS = [
  "North Indian",
  "South Indian",
  "Biryani",
  "Chinese",
  "Fast Food",
  "Pizza",
  "Burgers",
  "Rolls & Wraps",
  "Momos",
  "Desserts",
  "Beverages",
  "Street Food",
  "Mughlai",
  "Healthy Food",
  "Bakery",
  "Continental",
  "Italian",
  "Seafood",
];

export const OPERATING_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const ENTITY_TYPES = [
  "Proprietorship / Individual",
  "Partnership Firm",
  "Private Limited / LLP",
  "OPC / HUF",
];

export const STARTER_ITEM_CATEGORIES = [
  "Pizza",
  "Burger",
  "Biryani",
  "Drinks",
  "Dessert",
  "Chinese",
  "Indian",
  "South Indian",
  "Fast Food",
  "Snacks",
  "Pasta",
  "Noodles",
  "Rolls & Wraps",
  "Sandwich",
  "Momos",
  "Shawarma",
  "Kebabs",
  "Chaats",
  "Thali",
  "Salad",
  "Healthy Food",
  "Waffles",
  "Cakes & Pastries",
  "Ice Cream",
  "Shakes & Smoothies",
  "Mexican",
  "Italian",
];

export const isValidFssai = (value = "") => /^\d{14}$/.test(value.trim());
export const isValidPan = (value = "") =>
  /^[A-Z]{5}\d{4}[A-Z]$/.test(value.trim().toUpperCase());
export const isValidGst = (value = "") =>
  /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(value.trim().toUpperCase());
export const isValidIfsc = (value = "") =>
  /^[A-Z]{4}0[A-Z0-9]{6}$/.test(value.trim().toUpperCase());
export const isValidPhone = (value = "") => /^\d{10}$/.test(value.trim());
