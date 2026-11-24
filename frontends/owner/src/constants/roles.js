export const roles = [
  {
    key: "user",
    label: "Customer",
    icon: "🛍️",
    badge: "Customer",
    desc: "Browse menus, discover top restaurants & order delicious food",
    color: "#E23744",
    port: "5173",
    portalName: "Customer Web App",
  },
  {
    key: "deliveryBoy",
    label: "Delivery Partner",
    icon: "🛵",
    badge: "Delivery",
    desc: "Accept nearby deliveries, live GPS tracking & earn on every trip",
    color: "#10B981",
    port: "5175",
    portalName: "Delivery Partner App",
  },
  {
    key: "owner",
    label: "Restaurant Owner",
    icon: "🏪",
    badge: "Owner",
    desc: "Manage your restaurant outlet, edit menus & fulfill live orders",
    color: "#F59E0B",
    port: "5174",
    portalName: "Restaurant Owner Portal",
  },
  {
    key: "admin",
    label: "Platform Admin",
    icon: "👑",
    badge: "Admin",
    desc: "Platform command center, analytics, revenue & full system oversight",
    color: "#8B5CF6",
    port: "5176",
    portalName: "Admin Command Center",
  },
];

export default roles;
