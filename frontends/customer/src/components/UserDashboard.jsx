import { useState, useEffect, useMemo } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import Nav from "./Nav";
import { calculateShopsDeliveryMetrics } from "../utils/location";
import { isShopCurrentlyOpen } from "../utils/scheduleHelper";
import {
  HeroBanner,
  InspirationSection,
  TopChainsSection,
  FilterBar,
  RestaurantGrid,
} from "./userDashboard/index.js";

const UserDashboard = () => {
  const navigate = useNavigate();

  const userState = useSelector((state) => state.user);
  const { userData } = useSelector((state) => state.user);

  const [dashboardSearch, setDashboardSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  const [selectedRating, setSelectedRating] = useState("");
  const [selectedDeliveryTime, setSelectedDeliveryTime] = useState("");
  const [selectedVeg, setSelectedVeg] = useState("");
  const [selectedOffer, setSelectedOffer] = useState("");
  const [selectedSort, setSelectedSort] = useState("Relevance");

  const [openFilter, setOpenFilter] = useState(null);

  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem("userFavorites");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const toggleFavorite = (shopId, e) => {
    e.stopPropagation();
    const updated = { ...favorites, [shopId]: !favorites[shopId] };
    setFavorites(updated);
    try {
      localStorage.setItem("userFavorites", JSON.stringify(updated));
    } catch (err) {
      console.warn("Could not save favorites", err);
    }
  };

  const [selectedLocation, setSelectedLocation] = useState(() => {
    try {
      const saved = localStorage.getItem("selectedLocation");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const handleLocationChanged = (event) => {
      setSelectedLocation(event.detail);
    };
    window.addEventListener("locationChanged", handleLocationChanged);
    return () => {
      window.removeEventListener("locationChanged", handleLocationChanged);
    };
  }, []);

  const location = selectedLocation || userState?.city;
  const city =
    location?.city ||
    location?.town ||
    location?.village ||
    location?.municipality ||
    location?.county ||
    location?.state_district ||
    location?.state ||
    "your city";

  const rawShops = userState?.shopInMyCity;
  const userCoordinates = useMemo(() => {
    if (selectedLocation?.latitude != null && selectedLocation?.longitude != null) {
      return [Number(selectedLocation.longitude), Number(selectedLocation.latitude)];
    }
    if (Array.isArray(selectedLocation?.coordinates) && selectedLocation.coordinates.length >= 2) {
      return selectedLocation.coordinates;
    }
    return userData?.location?.coordinates || null;
  }, [selectedLocation, userData]);

  const shops = useMemo(() => {
    return calculateShopsDeliveryMetrics(rawShops || [], userCoordinates);
  }, [rawShops, userCoordinates]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    if (hour < 22) return "Good evening";
    return "Night cravings?";
  }, []);

  const filteredShops = useMemo(() => {
    let result = [...(shops || [])];
    const isSearching = Boolean(dashboardSearch.trim());

    if (!isSearching) {
      result = result.filter((shop) => isShopCurrentlyOpen(shop));
    }

    if (isSearching) {
      const q = dashboardSearch.trim().toLowerCase();

      result = result.filter(
        (shop) =>
          shop.name?.toLowerCase().includes(q) ||
          shop.address?.toLowerCase().includes(q) ||
          shop.city?.toLowerCase().includes(q) ||
          (shop.categories || []).some((c) =>
            c.toLowerCase().includes(q)
          ) ||
          (shop.items || []).some(
            (item) =>
              item.name?.toLowerCase().includes(q) ||
              item.category?.toLowerCase().includes(q)
          )
      );
    }
    if (selectedCategory !== "All") {
      result = result.filter((shop) =>
        (shop.items || []).some(
          (item) =>
            item.category?.trim().toLowerCase() ===
            selectedCategory.trim().toLowerCase()
        )
      );
    }
    if (selectedRating) {
      result = result.filter((shop) => {
        const rating = Number(shop.rating) || 0;
        if (selectedRating === "4.5+") {
          return rating >= 4.5;
        }
        if (selectedRating === "4.0+") {
          return rating >= 4.0;
        }
        if (selectedRating === "3.5+") {
          return rating >= 3.5;
        }
        if (selectedRating === "below-3.5") {
          return rating < 3.5;
        }
        return true;
      });
    }

    if (selectedDeliveryTime) {
      result = result.filter((shop) => {
        const time = shop.deliveryTime || 30;

        if (selectedDeliveryTime === "Under 15 min") {
          return time < 15;
        }
        if (selectedDeliveryTime === "15–30 min") {
          return time >= 15 && time <= 30;
        }
        if (selectedDeliveryTime === "30–45 min") {
          return time > 30 && time <= 45;
        }
        if (selectedDeliveryTime === "45+ min") {
          return time > 45;
        }
        return true;
      });
    }

    if (selectedVeg === "Pure Veg") {
      result = result.filter(
        (shop) =>
          shop.isVeg ||
          (shop.items || []).some(
            (item) => item.type?.toLowerCase() === "veg"
          )
      );
    }

    if (selectedVeg === "Non-Veg") {
      result = result.filter(
        (shop) =>
          !shop.isVeg &&
          !(shop.items || []).some(
            (item) => item.type?.toLowerCase() === "veg"
          )
      );
    }

    if (selectedOffer) {
      result = result.filter((shop) => {
        const offer = shop.offerPercentage || 0;
        if (selectedOffer === "20%+") {
          return offer >= 20;
        }
        if (selectedOffer === "30%+") {
          return offer >= 30;
        }
        if (selectedOffer === "50%+") {
          return offer >= 50;
        }
        if (selectedOffer === "All Offers") {
          return offer > 0;
        }
        return true;
      });
    }

    switch (selectedSort) {
      case "Rating":
        result.sort(
          (a, b) => (b.rating || 4.2) - (a.rating || 4.2)
        );
        break;

      case "Fast Delivery":
        result.sort(
          (a, b) =>
            (a.deliveryTime || 30) -
            (b.deliveryTime || 30)
        );
        break;

      case "Cost: Low to High":
        result.sort(
          (a, b) =>
            (a.priceForTwo || 300) -
            (b.priceForTwo || 300)
        );
        break;

      case "Cost: High to Low":
        result.sort(
          (a, b) =>
            (b.priceForTwo || 300) -
            (a.priceForTwo || 300)
        );
        break;

      default:
        break;
    }

    return result;
  }, [
    shops,
    dashboardSearch,
    selectedCategory,
    selectedRating,
    selectedDeliveryTime,
    selectedVeg,
    selectedOffer,
    selectedSort,
  ]);

  const clearAllFilters = () => {
    setDashboardSearch("");
    setSelectedCategory("All");
    setSelectedRating("");
    setSelectedDeliveryTime("");
    setSelectedVeg("");
    setSelectedOffer("");
    setSelectedSort("Relevance");
    setOpenFilter(null);
  };

  const hasActiveFilters =
    Boolean(dashboardSearch) ||
    selectedCategory !== "All" ||
    Boolean(selectedRating) ||
    Boolean(selectedDeliveryTime) ||
    Boolean(selectedVeg) ||
    Boolean(selectedOffer) ||
    selectedSort !== "Relevance";

  return (
    <div className="w-full min-h-screen bg-[#F8FAFC] dark:bg-[black] flex flex-col items-center antialiased text-slate-900 dark:text-zinc-100 font-sans overflow-x-hidden transition-colors duration-200">
      <Nav />
      <main className="w-full max-w-7xl flex flex-col gap-8 px-4 sm:px-6 lg:px-8 pt-8 sm:pt-20 mb-19 sm:mb-5">
        <HeroBanner
          greeting={greeting}
          userName={userData?.fullName}
          city={city}
        />

        <TopChainsSection
          shops={shops}
          city={city}
          onNavigate={navigate}
        />

        <InspirationSection
          city={city}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
        />
        <FilterBar
          selectedSort={selectedSort}
          setSelectedSort={setSelectedSort}
          selectedRating={selectedRating}
          setSelectedRating={setSelectedRating}
          selectedDeliveryTime={selectedDeliveryTime}
          setSelectedDeliveryTime={setSelectedDeliveryTime}
          selectedVeg={selectedVeg}
          setSelectedVeg={setSelectedVeg}
          selectedOffer={selectedOffer}
          setSelectedOffer={setSelectedOffer}
          openFilter={openFilter}
          setOpenFilter={setOpenFilter}
          hasActiveFilters={hasActiveFilters}
          clearAllFilters={clearAllFilters}
          filteredCount={filteredShops.length}
        />

        <RestaurantGrid
          city={city}
          filteredShops={filteredShops}
          favorites={favorites}
          onToggleFavorite={toggleFavorite}
          onNavigate={navigate}
          onClearFilters={clearAllFilters}
        />
      </main>
    </div>
  );
};

export default UserDashboard;
