import React, { useState } from "react";
import * as Icons from "./SvgIcons";

const ICONS_CATALOG = [
  {
    category: "Navigation & Arrows",
    icons: [
      { name: "ChevronDownIcon", component: Icons.ChevronDownIcon, id: "chevronDown" },
      { name: "ChevronUpIcon", component: Icons.ChevronUpIcon, id: "chevronUp" },
      { name: "ChevronLeftIcon", component: Icons.ChevronLeftIcon, id: "chevronLeft" },
      { name: "ChevronRightIcon", component: Icons.ChevronRightIcon, id: "chevronRight" },
      { name: "ArrowLeftIcon", component: Icons.ArrowLeftIcon, id: "arrowLeft" },
      { name: "ArrowRightIcon", component: Icons.ArrowRightIcon, id: "arrowRight" },
    ],
  },
  {
    category: "Actions & Controls",
    icons: [
      { name: "PlusIcon", component: Icons.PlusIcon, id: "plus" },
      { name: "MinusIcon", component: Icons.MinusIcon, id: "minus" },
      { name: "CloseIcon", component: Icons.CloseIcon, id: "close" },
      { name: "CheckIcon", component: Icons.CheckIcon, id: "check" },
      { name: "CheckCircleIcon", component: Icons.CheckCircleIcon, id: "checkCircle" },
      { name: "SearchIcon", component: Icons.SearchIcon, id: "search" },
      { name: "SortIcon", component: Icons.SortIcon, id: "sort" },
      { name: "SortAltIcon", component: Icons.SortAltIcon, id: "sortAlt" },
      { name: "FilterIcon", component: Icons.FilterIcon, id: "filter" },
      { name: "EditIcon", component: Icons.EditIcon, id: "edit" },
      { name: "TrashIcon", component: Icons.TrashIcon, id: "trash" },
      { name: "RefreshIcon", component: Icons.RefreshIcon, id: "refresh" },
      { name: "ShareIcon", component: Icons.ShareIcon, id: "share" },
      { name: "SpinnerIcon", component: Icons.SpinnerIcon, id: "spinner" },
    ],
  },
  {
    category: "Food, Store & Commerce",
    icons: [
      { name: "ShoppingBagIcon", component: Icons.ShoppingBagIcon, id: "shoppingBag" },
      { name: "ShoppingBasketIcon", component: Icons.ShoppingBasketIcon, id: "shoppingBasket" },
      { name: "StoreIcon", component: Icons.StoreIcon, id: "store" },
      { name: "StorefrontIcon", component: Icons.StorefrontIcon, id: "storefront" },
      { name: "UtensilsIcon", component: Icons.UtensilsIcon, id: "utensils" },
      { name: "TagIcon", component: Icons.TagIcon, id: "tag" },
      { name: "StarIcon", component: Icons.StarIcon, id: "star" },
      { name: "HeartIcon", component: Icons.HeartIcon, id: "heart" },
      { name: "VegBadgeIcon", component: Icons.VegBadgeIcon, id: "vegBadge" },
      { name: "NonVegBadgeIcon", component: Icons.NonVegBadgeIcon, id: "nonVegBadge" },
    ],
  },
  {
    category: "Delivery, Location & Time",
    icons: [
      { name: "MapPinIcon", component: Icons.MapPinIcon, id: "mapPin" },
      { name: "NavigationIcon", component: Icons.NavigationIcon, id: "navigation" },
      { name: "CrosshairIcon", component: Icons.CrosshairIcon, id: "crosshair" },
      { name: "DeliveryMotorcycleIcon", component: Icons.DeliveryMotorcycleIcon, id: "deliveryMotorcycle" },
      { name: "ClockIcon", component: Icons.ClockIcon, id: "clock" },
      { name: "CalendarIcon", component: Icons.CalendarIcon, id: "calendar" },
    ],
  },
  {
    category: "Account & App Features",
    icons: [
      { name: "WalletIcon", component: Icons.WalletIcon, id: "wallet" },
      { name: "ReceiptIcon", component: Icons.ReceiptIcon, id: "receipt" },
      { name: "UserIcon", component: Icons.UserIcon, id: "user" },
      { name: "SunIcon", component: Icons.SunIcon, id: "sun" },
      { name: "MoonIcon", component: Icons.MoonIcon, id: "moon" },
      { name: "AlertCircleIcon", component: Icons.AlertCircleIcon, id: "alertCircle" },
      { name: "ZapIcon", component: Icons.ZapIcon, id: "zap" },
    ],
  },
];

export const SvgIconsShowcase = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [copiedName, setCopiedName] = useState(null);
  const [iconColor, setIconColor] = useState("#ff4d2d");
  const [iconSize, setIconSize] = useState(24);

  const handleCopy = (name) => {
    navigator.clipboard.writeText(`<${name} />`);
    setCopiedName(name);
    setTimeout(() => setCopiedName(null), 1800);
  };

  const filteredCatalog = ICONS_CATALOG.map((section) => ({
    ...section,
    icons: section.icons.filter((item) =>
      item.name.toLowerCase().includes(searchTerm.toLowerCase())
    ),
  })).filter((section) => section.icons.length > 0);

  return (
    <div className="w-full max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 bg-white dark:bg-zinc-900 rounded-3xl border border-gray-150 dark:border-zinc-800 shadow-sm">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-gray-100 dark:border-zinc-800">
        <div>
          <span className="text-[10px] font-black uppercase tracking-widest text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/40 px-2.5 py-1 rounded-md border border-orange-200/50 dark:border-orange-900/50">
            Design System • SVG Icons
          </span>
          <h2 className="text-2xl font-black text-gray-900 dark:text-white mt-2">
            Application Icon Library
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-zinc-400 mt-1">
            Centralized, customizable vector SVG icons ready to import anywhere in the app.
          </p>
        </div>

        {/* Live Controls */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 px-3 py-1.5 rounded-xl">
            <span className="text-xs font-bold text-gray-600 dark:text-zinc-300">Size:</span>
            <input
              type="range"
              min="16"
              max="40"
              value={iconSize}
              onChange={(e) => setIconSize(Number(e.target.value))}
              className="w-20 cursor-pointer accent-orange-600"
            />
            <span className="text-xs font-mono font-bold text-gray-700 dark:text-zinc-200 w-7">
              {iconSize}px
            </span>
          </div>

          <div className="flex items-center gap-2 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 px-3 py-1.5 rounded-xl">
            <span className="text-xs font-bold text-gray-600 dark:text-zinc-300">Color:</span>
            <input
              type="color"
              value={iconColor}
              onChange={(e) => setIconColor(e.target.value)}
              className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
            />
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="my-6">
        <div className="relative">
          <Icons.SearchIcon
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-zinc-500"
          />
          <input
            type="text"
            placeholder="Search icons (e.g. chevron, plus, store, map, cart)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-2xl py-3 pl-11 pr-4 text-sm font-medium outline-none focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-zinc-500 transition-all"
          />
        </div>
      </div>

      {/* Icon Groups */}
      <div className="space-y-8">
        {filteredCatalog.map((section) => (
          <div key={section.category}>
            <h3 className="text-xs font-extrabold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-3">
              {section.category} ({section.icons.length})
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {section.icons.map((item) => {
                const IconComponent = item.component;
                const isCopied = copiedName === item.name;

                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => handleCopy(item.name)}
                    className={`group relative flex flex-col items-center justify-center p-3.5 rounded-2xl border transition-all cursor-pointer text-left ${isCopied
                        ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800"
                        : "bg-white dark:bg-zinc-850/60 border-gray-150 dark:border-zinc-800 hover:border-orange-300 dark:hover:border-orange-700 hover:shadow-md hover:-translate-y-0.5"
                      }`}
                  >
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center mb-2 transition-transform group-hover:scale-110"
                      style={{ color: iconColor }}
                    >
                      <IconComponent size={iconSize} />
                    </div>

                    <span className="text-[11px] font-bold text-gray-800 dark:text-zinc-200 truncate w-full text-center">
                      {item.name}
                    </span>

                    <span className="text-[9px] font-mono text-gray-400 dark:text-zinc-500 truncate w-full text-center mt-0.5">
                      {isCopied ? "✓ Copied!" : "Click to copy"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default SvgIconsShowcase;
