import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import axios from "axios";
import { motion } from "framer-motion";
import {
  FiShoppingBag,
  FiDollarSign,
  FiSearch,
  FiTrash2,
  FiPlus,
  FiChevronRight,
  FiEye,
  FiAlertCircle,
  FiCheckCircle,
  FiXCircle,
  FiArrowLeft,
  FiClock,
} from "react-icons/fi";
import {
  MdStorefront,
  MdOutlineDeliveryDining,
  MdOutlineAccountBalanceWallet,
} from "react-icons/md";
import { FaMotorcycle, FaCrown } from "react-icons/fa6";
import { serverUrl, glassToast, playNotificationSound } from "../config";
import AdminCouponsTab from "../components/AdminCouponsTab";
import AdminGoldTab from "../components/AdminGoldTab";
import AdminShopInspector from "../components/AdminShopInspector";
import AdminDeliveryInspector from "../components/AdminDeliveryInspector";
import AdminSidebar from "../components/AdminSidebar";
import AdminTopbar from "../components/AdminTopbar";
import {
  getAdminNavItemById,
  getShopInspectNavItemById,
  getDeliveryInspectNavItemById,
  VALID_INSPECT_TABS,
  VALID_DELIVERY_INSPECT_TABS,
} from "../constants/adminNav";
import { getAdminShopStatusMeta } from "../utils/scheduleHelper";
import { setUserData } from "../redux/userSlice";
import socket from "../socket";

const VALID_TABS = new Set([
  "overview",
  "orders",
  "shops",
  "delivery",
  "menu",
  "users",
  "coupons",
  "gold",
]);

const VingoOwner = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [searchParams, setSearchParams] = useSearchParams();
  const { userData } = useSelector((state) => state.user);

  const tabParam = searchParams.get("tab");
  const activeTab = VALID_TABS.has(tabParam) ? tabParam : "overview";
  const inspectShopId = searchParams.get("inspectShop") || "";
  const inspectOwnerId = searchParams.get("inspectOwner") || "";
  const inspectRiderId = searchParams.get("inspectRider") || "";
  const isDeliveryInspect = Boolean(inspectRiderId);
  const isInspectMode = Boolean(
    inspectShopId || inspectOwnerId || inspectRiderId
  );
  const inspectTabParam = searchParams.get("inspectTab");
  const validInspectTabsSet = isDeliveryInspect
    ? VALID_DELIVERY_INSPECT_TABS
    : VALID_INSPECT_TABS;
  const inspectActiveTab = validInspectTabsSet.has(inspectTabParam)
    ? inspectTabParam
    : "overview";
  const currentInspectKey = inspectShopId
    ? `shop:${inspectShopId}`
    : inspectOwnerId
      ? `owner:${inspectOwnerId}`
      : inspectRiderId
        ? `rider:${inspectRiderId}`
        : "";
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [, setScheduleTick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setScheduleTick((t) => t + 1);
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const setActiveTab = useCallback(
    (nextTab) => {
      if (!VALID_TABS.has(nextTab)) return;
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (nextTab === "overview") {
            next.delete("tab");
          } else {
            next.set("tab", nextTab);
          }
          next.delete("inspectShop");
          next.delete("inspectOwner");
          next.delete("inspectRider");
          next.delete("inspectTab");
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const setInspectActiveTab = useCallback(
    (nextTab) => {
      if (!validInspectTabsSet.has(nextTab)) return;
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (nextTab === "overview") {
            next.delete("inspectTab");
          } else {
            next.set("inspectTab", nextTab);
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams, validInspectTabsSet]
  );

  const [refreshing, setRefreshing] = useState(false);
  const [platformCodEnabled, setPlatformCodEnabled] = useState(true);
  const [togglingPlatformCod, setTogglingPlatformCod] = useState(false);

  const [stats, setStats] = useState({
    totalUsers: 0,
    totalOwners: 0,
    totalDeliveryBoys: 0,
    onlineDeliveryBoys: 0,
    pendingVerificationDeliveryBoys: 0,
    verifiedDeliveryBoys: 0,
    rejectedDeliveryBoys: 0,
    totalShops: 0,
    openShops: 0,
    pendingVerificationShops: 0,
    rejectedShops: 0,
    totalMenuItems: 0,
    totalOrders: 0,
    activeOrders: 0,
    deliveredOrders: 0,
    cancelledOrders: 0,
    totalRevenue: 0,
    platformCommission: 0,
  });
  const [recentOrders, setRecentOrders] = useState([]);
  const [recentShops, setRecentShops] = useState([]);

  const [shops, setShops] = useState([]);
  const [deliveryBoys, setDeliveryBoys] = useState([]);
  const [allOrders, setAllOrders] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [usersList, setUsersList] = useState([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [userRoleFilter, setUserRoleFilter] = useState("all");
  const [shopVerificationFilter, setShopVerificationFilter] = useState("all");
  const [deliveryVerificationFilter, setDeliveryVerificationFilter] =
    useState("all");

  const [loadedInspectKey, setLoadedInspectKey] = useState("");
  const [inspectorDetails, setInspectorDetails] = useState(null);
  const [verifyActionLoading, setVerifyActionLoading] = useState(false);
  const inspectorLoading = Boolean(
    currentInspectKey && loadedInspectKey !== currentInspectKey
  );
  const visibleInspectorDetails =
    currentInspectKey && loadedInspectKey === currentInspectKey
      ? inspectorDetails
      : null;

  const [showAddItemModal, setShowAddItemModal] = useState(false);
  const [newItemData, setNewItemData] = useState({
    shopId: "",
    name: "",
    price: "",
    originalPrice: "",
    gst: "",
    hasPackingFee: false,
    packingFee: "",
    category: "Fast Food",
    type: "Veg",
    description: "",
    image: "",
  });

  const fetchOverview = useCallback(async () => {
    try {
      setRefreshing(true);
      const { data } = await axios.get(`${serverUrl}/api/admin/overview`, {
        withCredentials: true,
      });
      if (data.success) {
        setStats(data.stats);
        setRecentOrders(data.recentOrders || []);
        setRecentShops(data.recentShops || []);
        if (data.platformSettings && typeof data.platformSettings.isCodEnabled === "boolean") {
          setPlatformCodEnabled(data.platformSettings.isCodEnabled);
        }
      }
    } catch (error) {
      console.error("Failed to fetch admin overview:", error);
    } finally {
      setRefreshing(false);
    }
  }, []);

  const fetchShops = useCallback(async () => {
    try {
      const { data } = await axios.get(`${serverUrl}/api/admin/shops`, {
        withCredentials: true,
      });
      if (data.success) {
        setShops(data.shops || []);
      }
    } catch (error) {
      console.error("Failed to fetch shops:", error);
    }
  }, []);

  const fetchDeliveryBoys = useCallback(async () => {
    try {
      const { data } = await axios.get(`${serverUrl}/api/admin/delivery-boys`, {
        withCredentials: true,
      });
      if (data.success) {
        setDeliveryBoys(data.deliveryBoys || []);
      }
    } catch (error) {
      console.error("Failed to fetch delivery boys:", error);
    }
  }, []);

  const fetchOrders = useCallback(async () => {
    try {
      const { data } = await axios.get(`${serverUrl}/api/admin/orders`, {
        params: { status: orderStatusFilter, search: searchQuery },
        withCredentials: true,
      });
      if (data.success) {
        setAllOrders(data.orders || []);
      }
    } catch (error) {
      console.error("Failed to fetch orders:", error);
    }
  }, [orderStatusFilter, searchQuery]);

  const fetchMenuItems = useCallback(async () => {
    try {
      const { data } = await axios.get(`${serverUrl}/api/admin/items`, {
        withCredentials: true,
      });
      if (data.success) {
        setMenuItems(data.items || []);
      }
    } catch (error) {
      console.error("Failed to fetch items:", error);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      const { data } = await axios.get(`${serverUrl}/api/admin/users`, {
        withCredentials: true,
      });
      if (data.success) {
        setUsersList(data.users || []);
      }
    } catch (error) {
      console.error("Failed to fetch users:", error);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    const init = async () => {
      try {
        const { data } = await axios.get(`${serverUrl}/api/admin/overview`, {
          withCredentials: true,
        });
        if (!ignore && data.success) {
          setStats(data.stats);
          setRecentOrders(data.recentOrders || []);
          setRecentShops(data.recentShops || []);
        }
      } catch (err) {
        console.error(err);
      }
    };
    init();
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    let ignore = false;
    const loadTab = async () => {
      try {
        if (activeTab === "shops") {
          const { data } = await axios.get(`${serverUrl}/api/admin/shops`, { withCredentials: true });
          if (!ignore && data.success) setShops(data.shops || []);
        } else if (activeTab === "delivery") {
          const { data } = await axios.get(`${serverUrl}/api/admin/delivery-boys`, { withCredentials: true });
          if (!ignore && data.success) setDeliveryBoys(data.deliveryBoys || []);
        } else if (activeTab === "orders") {
          const { data } = await axios.get(`${serverUrl}/api/admin/orders`, {
            params: { status: orderStatusFilter, search: searchQuery },
            withCredentials: true,
          });
          if (!ignore && data.success) setAllOrders(data.orders || []);
        } else if (activeTab === "menu") {
          const { data } = await axios.get(`${serverUrl}/api/admin/items`, { withCredentials: true });
          if (!ignore && data.success) setMenuItems(data.items || []);
        } else if (activeTab === "users") {
          const { data } = await axios.get(`${serverUrl}/api/admin/users`, { withCredentials: true });
          if (!ignore && data.success) setUsersList(data.users || []);
        }
      } catch (err) {
        console.error(err);
      }
    };
    loadTab();
    return () => {
      ignore = true;
    };
  }, [activeTab, orderStatusFilter, searchQuery]);

  useEffect(() => {
    if (!socket) return;

    const handleNewOrder = (data) => {
      playNotificationSound();
      glassToast(`🔔 New Order on Vingo! #${data._id?.slice(-6) || ""}`, "success");
      setStats((prev) => ({
        ...prev,
        totalOrders: prev.totalOrders + 1,
        activeOrders: prev.activeOrders + 1,
      }));
      setRecentOrders((prev) => [data, ...prev.slice(0, 9)]);
      setAllOrders((prev) => [data, ...prev]);
    };

    const handleUpdateStatus = (data) => {
      setAllOrders((prev) =>
        prev.map((ord) => {
          if (ord._id?.toString() === data.orderId?.toString()) {
            return {
              ...ord,
              orderStatus: data.orderStatus || data.status,
              shopOrders: ord.shopOrders?.map((so) => ({
                ...so,
                status: data.status,
              })),
            };
          }
          return ord;
        })
      );
    };

    const handleShopVerificationUpdated = (data) => {
      if (!data?.shopId) return;
      setShops((prev) =>
        prev.map((s) =>
          s._id === data.shopId
            ? {
              ...s,
              onboardingStatus: data.onboardingStatus,
              verificationNote: data.verificationNote,
              isOpen: data.isOpen,
            }
            : s
        )
      );
      setRecentShops((prev) =>
        prev.map((s) =>
          s._id === data.shopId
            ? {
              ...s,
              onboardingStatus: data.onboardingStatus,
              isOpen: data.isOpen,
            }
            : s
        )
      );
      setInspectorDetails((prev) =>
        prev
          ? {
            ...prev,
            shop:
              prev.shop?._id === data.shopId
                ? {
                  ...prev.shop,
                  onboardingStatus: data.onboardingStatus,
                  verificationNote: data.verificationNote,
                  isOpen: data.isOpen,
                }
                : prev.shop,
            ownerShops: Array.isArray(prev.ownerShops)
              ? prev.ownerShops.map((os) =>
                os._id === data.shopId
                  ? {
                    ...os,
                    onboardingStatus: data.onboardingStatus,
                    verificationNote: data.verificationNote,
                    isOpen: data.isOpen,
                  }
                  : os
              )
              : prev.ownerShops,
          }
          : prev
      );
    };

    const handleDeliveryVerificationUpdated = (data) => {
      if (!data?.boyId) return;
      setDeliveryBoys((prev) =>
        prev.map((b) =>
          b._id === data.boyId
            ? {
              ...b,
              deliveryOnboardingStatus: data.deliveryOnboardingStatus,
              deliveryVerificationNote: data.deliveryVerificationNote,
              isOnline:
                data.isOnline !== undefined ? data.isOnline : b.isOnline,
              isDutyOnline:
                data.isDutyOnline !== undefined
                  ? data.isDutyOnline
                  : b.isDutyOnline,
            }
            : b
        )
      );
      setInspectorDetails((prev) =>
        prev && prev.deliveryBoy?._id === data.boyId
          ? {
            ...prev,
            deliveryBoy: {
              ...prev.deliveryBoy,
              deliveryOnboardingStatus: data.deliveryOnboardingStatus,
              deliveryVerificationNote: data.deliveryVerificationNote,
              isOnline:
                data.isOnline !== undefined
                  ? data.isOnline
                  : prev.deliveryBoy.isOnline,
              isDutyOnline:
                data.isDutyOnline !== undefined
                  ? data.isDutyOnline
                  : prev.deliveryBoy.isDutyOnline,
            },
          }
          : prev
      );
      fetchOverview();
    };

    const handleDeliveryPartnerSubmitted = (data) => {
      playNotificationSound();
      glassToast(
        `🛵 New Rider KYC Submitted: ${data?.fullName || "Delivery Partner"}`,
        "success"
      );
      fetchOverview();
      fetchDeliveryBoys();
    };

    const handlePlatformSettingsUpdated = (data) => {
      if (data && typeof data.isCodEnabled === "boolean") {
        setPlatformCodEnabled(data.isCodEnabled);
      }
    };

    const handleShopStatusUpdated = (data) => {
      if (!data?.shopId) return;
      const sid = data.shopId.toString();
      const shopPatch = {
        ...(typeof data.isOpen === "boolean" ? { isOpen: data.isOpen } : {}),
        ...(typeof data.rushMode === "boolean" ? { rushMode: data.rushMode } : {}),
        ...(typeof data.isCodEnabled === "boolean"
          ? { isCodEnabled: data.isCodEnabled }
          : {}),
        ...(typeof data.isGoldPartner === "boolean"
          ? { isGoldPartner: data.isGoldPartner }
          : {}),
        ...(data.goldExtraDiscountPercent !== undefined
          ? { goldExtraDiscountPercent: data.goldExtraDiscountPercent }
          : {}),
        ...(data.goldExtraDiscountMaxCap !== undefined
          ? { goldExtraDiscountMaxCap: data.goldExtraDiscountMaxCap }
          : {}),
        ...(data.goldMinOrderValue !== undefined
          ? { goldMinOrderValue: data.goldMinOrderValue }
          : {}),
        ...(data.goldDineOutDiscountPercent !== undefined
          ? { goldDineOutDiscountPercent: data.goldDineOutDiscountPercent }
          : {}),
      };
      if (Object.keys(shopPatch).length === 0) return;

      setShops((prev) =>
        prev.map((s) => (s._id === sid ? { ...s, ...shopPatch } : s))
      );
      setRecentShops((prev) =>
        prev.map((s) => (s._id === sid ? { ...s, ...shopPatch } : s))
      );
      setInspectorDetails((prev) =>
        prev
          ? {
            ...prev,
            shop:
              prev.shop?._id === sid
                ? { ...prev.shop, ...shopPatch }
                : prev.shop,
            ownerShops: Array.isArray(prev.ownerShops)
              ? prev.ownerShops.map((os) =>
                os._id === sid ? { ...os, ...shopPatch } : os
              )
              : prev.ownerShops,
          }
          : prev
      );
    };

    const handleGoldAdminUpdated = (data) => {
      if (data?.userId && data?.member?.goldMembership) {
        const uid = data.userId.toString();
        setUsersList((prev) =>
          prev.map((u) =>
            u._id?.toString() === uid
              ? { ...u, goldMembership: data.member.goldMembership }
              : u
          )
        );
      }
      fetchOverview();
    };

    socket.on("newOrder", handleNewOrder);
    socket.on("update-status", handleUpdateStatus);
    socket.on("shop-verification-updated", handleShopVerificationUpdated);
    socket.on("shop-status-updated", handleShopStatusUpdated);
    socket.on("platform-settings-updated", handlePlatformSettingsUpdated);
    socket.on("gold-admin-updated", handleGoldAdminUpdated);
    socket.on("gold-subscription-updated", handleGoldAdminUpdated);
    socket.on(
      "delivery-verification-updated",
      handleDeliveryVerificationUpdated
    );
    socket.on("delivery-partner-submitted", handleDeliveryPartnerSubmitted);

    return () => {
      socket.off("newOrder", handleNewOrder);
      socket.off("update-status", handleUpdateStatus);
      socket.off("shop-verification-updated", handleShopVerificationUpdated);
      socket.off("shop-status-updated", handleShopStatusUpdated);
      socket.off("platform-settings-updated", handlePlatformSettingsUpdated);
      socket.off("gold-admin-updated", handleGoldAdminUpdated);
      socket.off("gold-subscription-updated", handleGoldAdminUpdated);
      socket.off(
        "delivery-verification-updated",
        handleDeliveryVerificationUpdated
      );
      socket.off("delivery-partner-submitted", handleDeliveryPartnerSubmitted);
    };
  }, [fetchOverview, fetchDeliveryBoys]);

  const handleClaimAdmin = async () => {
    try {
      const { data } = await axios.post(
        `${serverUrl}/api/admin/claim-admin`,
        {},
        { withCredentials: true }
      );
      if (data.success) {
        dispatch(setUserData({ ...userData, role: "admin" }));
        glassToast("👑 You are now the Vingo Platform Owner (Admin)!", "success");
        fetchOverview();
      }
    } catch (error) {
      glassToast(error.response?.data?.message || "Failed to claim admin role", "error");
    }
  };

  const exitInspector = useCallback(
    (targetTab) => {
      const wasDelivery = Boolean(searchParams.get("inspectRider"));
      setInspectorDetails(null);
      setLoadedInspectKey("");
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete("inspectShop");
        next.delete("inspectOwner");
        next.delete("inspectRider");
        next.delete("inspectTab");
        if (targetTab) {
          if (targetTab === "overview") {
            next.delete("tab");
          } else if (VALID_TABS.has(targetTab)) {
            next.set("tab", targetTab);
          }
        } else if (!next.get("tab")) {
          next.set("tab", wasDelivery ? "delivery" : "shops");
        }
        return next;
      });
      if (!targetTab || targetTab === "shops") {
        setShopVerificationFilter("all");
      }
      if (!targetTab || targetTab === "delivery") {
        setDeliveryVerificationFilter("all");
      }
    },
    [
      searchParams,
      setSearchParams,
      setShopVerificationFilter,
      setDeliveryVerificationFilter,
    ]
  );

  const openShopInspector = useCallback(
    (shopId) => {
      if (!shopId) return;
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (!next.get("tab")) {
          next.set("tab", "shops");
        }
        next.set("inspectShop", shopId);
        next.delete("inspectOwner");
        next.delete("inspectRider");
        next.delete("inspectTab");
        return next;
      });
    },
    [setSearchParams]
  );

  const openOwnerInspector = useCallback(
    (ownerId) => {
      if (!ownerId) return;
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("inspectOwner", ownerId);
        next.delete("inspectShop");
        next.delete("inspectRider");
        next.delete("inspectTab");
        return next;
      });
    },
    [setSearchParams]
  );

  const openDeliveryInspector = useCallback(
    (boyId) => {
      if (!boyId) return;
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (!next.get("tab")) {
          next.set("tab", "delivery");
        }
        next.set("inspectRider", boyId);
        next.delete("inspectShop");
        next.delete("inspectOwner");
        next.delete("inspectTab");
        return next;
      });
    },
    [setSearchParams]
  );

  const reloadInspector = useCallback(async () => {
    if (!currentInspectKey) return;
    const endpoint = inspectShopId
      ? `${serverUrl}/api/admin/shops/${inspectShopId}/details`
      : inspectRiderId
        ? `${serverUrl}/api/admin/delivery-boys/${inspectRiderId}/details`
        : `${serverUrl}/api/admin/owners/${inspectOwnerId}/details`;
    try {
      const { data } = await axios.get(endpoint, { withCredentials: true });
      if (data.success) {
        setInspectorDetails(data);
        setLoadedInspectKey(currentInspectKey);
      }
    } catch (error) {
      glassToast(
        error.response?.data?.message || "Failed to refresh inspection details",
        "error"
      );
    }
  }, [currentInspectKey, inspectShopId, inspectOwnerId, inspectRiderId]);

  useEffect(() => {
    if (!currentInspectKey) return;
    let ignore = false;
    const endpoint = inspectShopId
      ? `${serverUrl}/api/admin/shops/${inspectShopId}/details`
      : inspectRiderId
        ? `${serverUrl}/api/admin/delivery-boys/${inspectRiderId}/details`
        : `${serverUrl}/api/admin/owners/${inspectOwnerId}/details`;

    const loadInspector = async () => {
      try {
        const { data } = await axios.get(endpoint, { withCredentials: true });
        if (!ignore && data.success) {
          setInspectorDetails(data);
          setLoadedInspectKey(currentInspectKey);
        }
      } catch (error) {
        if (!ignore) {
          glassToast(
            error.response?.data?.message || "Failed to load inspection details",
            "error"
          );
          exitInspector();
        }
      }
    };

    loadInspector();
    return () => {
      ignore = true;
    };
  }, [
    currentInspectKey,
    inspectShopId,
    inspectOwnerId,
    inspectRiderId,
    exitInspector,
  ]);

  const handleVerifyShop = async (shopId, action, note = "") => {
    setVerifyActionLoading(true);
    try {
      const { data } = await axios.put(
        `${serverUrl}/api/admin/shops/${shopId}/verify`,
        { action, note },
        { withCredentials: true }
      );
      if (data.success) {
        glassToast(data.message, action === "verify" ? "success" : "error");
        setShops((prev) =>
          prev.map((s) =>
            s._id === shopId ? { ...s, ...data.shop, orderStats: s.orderStats } : s
          )
        );
        setRecentShops((prev) =>
          prev.map((s) => (s._id === shopId ? { ...s, ...data.shop } : s))
        );
        setInspectorDetails((prev) =>
          prev && prev.shop?._id === shopId
            ? {
              ...prev,
              shop: { ...prev.shop, ...data.shop, orderStats: prev.shop.orderStats },
              ownerShops: prev.ownerShops.map((os) =>
                os._id === shopId
                  ? { ...os, ...data.shop, orderStats: os.orderStats }
                  : os
              ),
            }
            : prev
        );
        fetchOverview();
      }
    } catch (error) {
      glassToast(
        error.response?.data?.message || "Failed to update verification status",
        "error"
      );
    } finally {
      setVerifyActionLoading(false);
    }
  };

  const handleToggleShopStatus = async (shop) => {
    if (
      !shop.isOpen &&
      ["draft", "under_review", "rejected"].includes(shop.onboardingStatus)
    ) {
      glassToast("Verify this restaurant first before making it live.", "error");
      return;
    }
    try {
      const updatedStatus = !shop.isOpen;
      const { data } = await axios.put(
        `${serverUrl}/api/admin/shops/${shop._id}`,
        { isOpen: updatedStatus },
        { withCredentials: true }
      );
      if (data.success) {
        setShops((prev) =>
          prev.map((s) => (s._id === shop._id ? { ...s, isOpen: updatedStatus } : s))
        );
        setInspectorDetails((prev) =>
          prev
            ? {
              ...prev,
              shop:
                prev.shop?._id === shop._id
                  ? { ...prev.shop, isOpen: updatedStatus }
                  : prev.shop,
              ownerShops: Array.isArray(prev.ownerShops)
                ? prev.ownerShops.map((os) =>
                  os._id === shop._id ? { ...os, isOpen: updatedStatus } : os
                )
                : prev.ownerShops,
            }
            : prev
        );
        glassToast(`${shop.name} is now ${updatedStatus ? "OPEN" : "CLOSED"}`);
      }
    } catch (error) {
      glassToast(
        error.response?.data?.message || "Failed to update shop status",
        "error"
      );
    }
  };

  const handleToggleShopCod = async (shop) => {
    if (!shop?._id) return;
    const nextCod = !(shop.isCodEnabled !== false);
    try {
      const { data } = await axios.put(
        `${serverUrl}/api/admin/shops/${shop._id}`,
        { isCodEnabled: nextCod },
        { withCredentials: true }
      );
      if (data.success) {
        setShops((prev) =>
          prev.map((s) => (s._id === shop._id ? { ...s, isCodEnabled: nextCod } : s))
        );
        setInspectorDetails((prev) =>
          prev
            ? {
              ...prev,
              shop:
                prev.shop?._id === shop._id
                  ? { ...prev.shop, isCodEnabled: nextCod }
                  : prev.shop,
              ownerShops: Array.isArray(prev.ownerShops)
                ? prev.ownerShops.map((os) =>
                  os._id === shop._id ? { ...os, isCodEnabled: nextCod } : os
                )
                : prev.ownerShops,
            }
            : prev
        );
        glassToast(
          `Cash on Delivery for ${shop.name} is now ${nextCod ? "ON" : "OFF"}`,
          nextCod ? "success" : "error"
        );
      }
    } catch (error) {
      glassToast(
        error.response?.data?.message || "Failed to update shop COD setting",
        "error"
      );
    }
  };

  const handleToggleShopGold = async (shop) => {
    if (!shop?._id) return;
    const nextGold = !(shop.isGoldPartner !== false);
    try {
      const { data } = await axios.put(
        `${serverUrl}/api/admin/shops/${shop._id}`,
        { isGoldPartner: nextGold },
        { withCredentials: true }
      );
      if (data.success) {
        setShops((prev) =>
          prev.map((s) => (s._id === shop._id ? { ...s, isGoldPartner: nextGold } : s))
        );
        setInspectorDetails((prev) =>
          prev
            ? {
              ...prev,
              shop:
                prev.shop?._id === shop._id
                  ? { ...prev.shop, isGoldPartner: nextGold }
                  : prev.shop,
              ownerShops: Array.isArray(prev.ownerShops)
                ? prev.ownerShops.map((os) =>
                  os._id === shop._id ? { ...os, isGoldPartner: nextGold } : os
                )
                : prev.ownerShops,
            }
            : prev
        );
        glassToast(
          `Vingo Gold Partner for ${shop.name} is now ${nextGold ? "ON" : "OFF"}`,
          nextGold ? "success" : "error"
        );
      }
    } catch (error) {
      glassToast(
        error.response?.data?.message || "Failed to update Gold Partner status",
        "error"
      );
    }
  };

  const handleUpdateShopGoldSettings = async (shop, goldPayload) => {
    if (!shop?._id) return false;
    try {
      const { data } = await axios.put(
        `${serverUrl}/api/admin/shops/${shop._id}`,
        goldPayload,
        { withCredentials: true }
      );
      if (data.success) {
        const patch = {
          isGoldPartner: data.shop?.isGoldPartner ?? goldPayload.isGoldPartner,
          goldExtraDiscountPercent:
            data.shop?.goldExtraDiscountPercent ?? goldPayload.goldExtraDiscountPercent,
          goldExtraDiscountMaxCap:
            data.shop?.goldExtraDiscountMaxCap ?? goldPayload.goldExtraDiscountMaxCap,
          goldMinOrderValue: data.shop?.goldMinOrderValue ?? goldPayload.goldMinOrderValue,
          goldDineOutDiscountPercent:
            data.shop?.goldDineOutDiscountPercent ?? goldPayload.goldDineOutDiscountPercent,
        };
        setShops((prev) =>
          prev.map((s) => (s._id === shop._id ? { ...s, ...patch } : s))
        );
        setInspectorDetails((prev) =>
          prev
            ? {
              ...prev,
              shop:
                prev.shop?._id === shop._id
                  ? { ...prev.shop, ...patch }
                  : prev.shop,
              ownerShops: Array.isArray(prev.ownerShops)
                ? prev.ownerShops.map((os) =>
                  os._id === shop._id ? { ...os, ...patch } : os
                )
                : prev.ownerShops,
            }
            : prev
        );
        glassToast(`👑 Gold Partner settings saved for ${shop.name}`, "success");
        return true;
      }
    } catch (error) {
      glassToast(
        error.response?.data?.message || "Failed to update Gold Partner settings",
        "error"
      );
    }
    return false;
  };

  const handleTogglePlatformCod = async (nextState) => {
    if (togglingPlatformCod || nextState === platformCodEnabled) return;
    setTogglingPlatformCod(true);
    try {
      const { data } = await axios.put(
        `${serverUrl}/api/admin/settings`,
        { isCodEnabled: nextState },
        { withCredentials: true }
      );
      if (data.success) {
        const resolved = data.platformSettings?.isCodEnabled !== false;
        setPlatformCodEnabled(resolved);
        glassToast(
          resolved
            ? "💵 Global Cash on Delivery turned ON across all outlets"
            : "💳 Global Cash on Delivery turned OFF (Online Payment Only)",
          resolved ? "success" : "error"
        );
      }
    } catch (error) {
      glassToast(
        error.response?.data?.message || "Failed to update global COD setting",
        "error"
      );
    } finally {
      setTogglingPlatformCod(false);
    }
  };

  const handleDeleteShop = async (shopId) => {
    if (!window.confirm("Are you sure you want to permanently delete this restaurant and all its dishes?")) return;
    try {
      const { data } = await axios.delete(`${serverUrl}/api/admin/shops/${shopId}`, {
        withCredentials: true,
      });
      if (data.success) {
        setShops((prev) => prev.filter((s) => s._id !== shopId));
        if (inspectShopId === shopId) {
          exitInspector("shops");
        }
        glassToast("Restaurant deleted successfully", "success");
      }
    } catch {
      glassToast("Failed to delete restaurant", "error");
    }
  };

  const handleVerifyDeliveryBoy = async (boyId, action, note = "") => {
    setVerifyActionLoading(true);
    try {
      const { data } = await axios.put(
        `${serverUrl}/api/admin/delivery-boys/${boyId}/verify`,
        { action, note },
        { withCredentials: true }
      );
      if (data.success) {
        glassToast(data.message, action === "verify" ? "success" : "error");
        setDeliveryBoys((prev) =>
          prev.map((b) =>
            b._id === boyId
              ? {
                ...b,
                ...data.deliveryBoy,
                completedOrdersCount: b.completedOrdersCount,
                activeAssignment: b.activeAssignment,
                tripStats: b.tripStats,
              }
              : b
          )
        );
        setInspectorDetails((prev) =>
          prev && prev.deliveryBoy?._id === boyId
            ? {
              ...prev,
              deliveryBoy: {
                ...prev.deliveryBoy,
                ...data.deliveryBoy,
                tripStats: prev.deliveryBoy.tripStats,
              },
            }
            : prev
        );
        fetchOverview();
      }
    } catch (error) {
      glassToast(
        error.response?.data?.message ||
        "Failed to update delivery partner verification",
        "error"
      );
    } finally {
      setVerifyActionLoading(false);
    }
  };

  const handleToggleBoyOnline = async (boy) => {
    if (!boy.isOnline && boy.deliveryOnboardingStatus !== "verified") {
      glassToast(
        "Verify this delivery partner's KYC first before setting them Online.",
        "error"
      );
      return;
    }
    try {
      const updatedOnline = !boy.isOnline;
      const { data } = await axios.put(
        `${serverUrl}/api/admin/delivery-boys/${boy._id}`,
        { isOnline: updatedOnline },
        { withCredentials: true }
      );
      if (data.success) {
        setDeliveryBoys((prev) =>
          prev.map((b) =>
            b._id === boy._id ? { ...b, isOnline: updatedOnline } : b
          )
        );
        setInspectorDetails((prev) =>
          prev && prev.deliveryBoy?._id === boy._id
            ? {
              ...prev,
              deliveryBoy: {
                ...prev.deliveryBoy,
                isOnline: updatedOnline,
              },
            }
            : prev
        );
        glassToast(
          `${boy.fullName} marked as ${updatedOnline ? "ONLINE" : "OFFLINE"}`,
          "success"
        );
        fetchOverview();
      }
    } catch (error) {
      glassToast(
        error.response?.data?.message || "Failed to update status",
        "error"
      );
    }
  };

  const handleDeleteDeliveryBoy = async (boyId) => {
    if (!window.confirm("Are you sure you want to delete this delivery partner account?")) return;
    try {
      const { data } = await axios.delete(`${serverUrl}/api/admin/delivery-boys/${boyId}`, {
        withCredentials: true,
      });
      if (data.success) {
        setDeliveryBoys((prev) => prev.filter((b) => b._id !== boyId));
        glassToast("Delivery partner removed", "success");
      }
    } catch {
      glassToast("Failed to delete delivery partner", "error");
    }
  };

  const handleUpdateOrderStatus = async (orderId, newStatus, shopId) => {
    try {
      const { data } = await axios.put(
        `${serverUrl}/api/admin/orders/${orderId}/status`,
        { status: newStatus, ...(shopId ? { shopId } : {}) },
        { withCredentials: true }
      );
      if (data.success) {
        setAllOrders((prev) =>
          prev.map((o) => (o._id === orderId ? { ...o, orderStatus: newStatus } : o))
        );
        setInspectorDetails((prev) =>
          prev && Array.isArray(prev.orders)
            ? {
              ...prev,
              orders: prev.orders.map((ord) =>
                ord._id === orderId ? { ...ord, status: newStatus } : ord
              ),
            }
            : prev
        );
        glassToast(`Order status updated to ${newStatus}`, "success");
      }
    } catch {
      glassToast("Failed to update order status", "error");
    }
  };

  const handleToggleItemAvailability = async (item) => {
    try {
      const updated = !item.isAvailable;
      const { data } = await axios.put(
        `${serverUrl}/api/admin/items/${item._id}`,
        { isAvailable: updated },
        { withCredentials: true }
      );
      if (data.success) {
        setMenuItems((prev) =>
          prev.map((i) => (i._id === item._id ? { ...i, isAvailable: updated } : i))
        );
        setInspectorDetails((prev) =>
          prev && prev.shop
            ? {
              ...prev,
              shop: {
                ...prev.shop,
                items: (prev.shop.items || []).map((i) =>
                  i._id === item._id ? { ...i, isAvailable: updated } : i
                ),
              },
            }
            : prev
        );
        glassToast(`${item.name} is now ${updated ? "IN STOCK" : "OUT OF STOCK"}`);
      }
    } catch {
      glassToast("Failed to update item availability", "error");
    }
  };

  const handleDeleteItem = async (itemId) => {
    if (!window.confirm("Are you sure you want to delete this dish from the menu?")) return;
    try {
      const { data } = await axios.delete(`${serverUrl}/api/admin/items/${itemId}`, {
        withCredentials: true,
      });
      if (data.success) {
        setMenuItems((prev) => prev.filter((i) => i._id !== itemId));
        setInspectorDetails((prev) =>
          prev && prev.shop
            ? {
              ...prev,
              shop: {
                ...prev.shop,
                items: (prev.shop.items || []).filter((i) => i._id !== itemId),
              },
            }
            : prev
        );
        glassToast("Dish removed from menu", "success");
      }
    } catch {
      glassToast("Failed to delete dish", "error");
    }
  };

  const handleAddItem = async (e) => {
    e.preventDefault();
    if (
      newItemData.hasPackingFee &&
      (newItemData.packingFee === "" || Number(newItemData.packingFee) <= 0)
    ) {
      glassToast("Please enter a valid packaging charge amount (> ₹0).", "error");
      return;
    }
    try {
      const payload = {
        ...newItemData,
        gst: newItemData.gst !== "" ? Number(newItemData.gst) || 0 : 0,
        hasPackingFee: Boolean(newItemData.hasPackingFee),
        packingFee: newItemData.hasPackingFee
          ? Number(newItemData.packingFee) || 0
          : 0,
      };
      const { data } = await axios.post(`${serverUrl}/api/admin/items`, payload, {
        withCredentials: true,
      });
      if (data.success) {
        setMenuItems((prev) => [data.item, ...prev]);
        setShowAddItemModal(false);
        setNewItemData({
          shopId: "",
          name: "",
          price: "",
          originalPrice: "",
          gst: "",
          hasPackingFee: false,
          packingFee: "",
          category: "Fast Food",
          type: "Veg",
          description: "",
          image: "",
        });
        glassToast("Dish added to menu successfully!", "success");
      }
    } catch (error) {
      glassToast(error.response?.data?.message || "Failed to add dish", "error");
    }
  };

  const handleUpdateUserRole = async (userId, newRole) => {
    try {
      const { data } = await axios.put(
        `${serverUrl}/api/admin/users/${userId}/role`,
        { role: newRole },
        { withCredentials: true }
      );
      if (data.success) {
        setUsersList((prev) =>
          prev.map((u) => (u._id === userId ? { ...u, role: newRole } : u))
        );
        glassToast(`User role updated to ${newRole}`, "success");
      }
    } catch {
      glassToast("Failed to update user role", "error");
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm("Are you sure you want to delete this user?")) return;
    try {
      const { data } = await axios.delete(`${serverUrl}/api/admin/users/${userId}`, {
        withCredentials: true,
      });
      if (data.success) {
        setUsersList((prev) => prev.filter((u) => u._id !== userId));
        glassToast("User deleted successfully", "success");
      }
    } catch {
      glassToast("Failed to delete user", "error");
    }
  };

  const filteredShops = useMemo(() => {
    return shops.filter((s) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        s.name?.toLowerCase().includes(q) ||
        s.city?.toLowerCase().includes(q) ||
        s.owner?.fullName?.toLowerCase().includes(q) ||
        s.owner?.email?.toLowerCase().includes(q) ||
        s.fssaiNumber?.toLowerCase().includes(q) ||
        s.panNumber?.toLowerCase().includes(q);
      const isVerified = !["draft", "under_review", "rejected"].includes(
        s.onboardingStatus
      );
      const matchesVerification =
        shopVerificationFilter === "all" ||
        (shopVerificationFilter === "verified" && isVerified) ||
        (shopVerificationFilter !== "verified" &&
          s.onboardingStatus === shopVerificationFilter);
      return matchesSearch && matchesVerification;
    });
  }, [shops, searchQuery, shopVerificationFilter]);

  const filteredDeliveryBoys = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deliveryBoys.filter((b) => {
      const status = b.deliveryOnboardingStatus || "not_submitted";
      const matchesStatus =
        deliveryVerificationFilter === "all" ||
        status === deliveryVerificationFilter;
      const matchesSearch =
        !q ||
        b.fullName?.toLowerCase().includes(q) ||
        b.email?.toLowerCase().includes(q) ||
        b.mobile?.toLowerCase().includes(q) ||
        b.alternateMobile?.toLowerCase().includes(q) ||
        b.vehicleNumber?.toLowerCase().includes(q) ||
        b.vehicleModel?.toLowerCase().includes(q) ||
        b.city?.toLowerCase().includes(q) ||
        b.workZone?.toLowerCase().includes(q) ||
        b.drivingLicenseNumber?.toLowerCase().includes(q) ||
        b.aadhaarNumber?.toLowerCase().includes(q) ||
        b.panNumber?.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [deliveryBoys, searchQuery, deliveryVerificationFilter]);

  const filteredMenuItems = useMemo(() => {
    return menuItems.filter((i) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        i.name?.toLowerCase().includes(q) ||
        i.shop?.name?.toLowerCase().includes(q) ||
        i.category?.toLowerCase().includes(q);
      const matchCategory =
        categoryFilter === "all" || i.category?.toLowerCase() === categoryFilter.toLowerCase();
      return matchSearch && matchCategory;
    });
  }, [menuItems, searchQuery, categoryFilter]);

  const filteredUsers = useMemo(() => {
    return usersList.filter((u) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        u.fullName?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.mobile?.toLowerCase().includes(q);
      const matchRole = userRoleFilter === "all" || u.role === userRoleFilter;
      return matchSearch && matchRole;
    });
  }, [usersList, searchQuery, userRoleFilter]);

  const activeSection = getAdminNavItemById(activeTab);
  const activeInspectSection = isDeliveryInspect
    ? getDeliveryInspectNavItemById(inspectActiveTab)
    : getShopInspectNavItemById(inspectActiveTab);
  const ActiveSectionIcon = isInspectMode
    ? activeInspectSection.icon
    : activeSection.icon;
  const inspectBackLabel =
    activeTab === "users"
      ? "Back to Users & Roles"
      : isDeliveryInspect
        ? "Back to Delivery Partners"
        : "Back to All Shops";
  const inspectContext = isInspectMode
    ? isDeliveryInspect
      ? {
        active: true,
        type: "delivery",
        deliveryBoy: visibleInspectorDetails?.deliveryBoy || null,
        tripStats:
          visibleInspectorDetails?.tripStats ||
          visibleInspectorDetails?.deliveryBoy?.tripStats ||
          null,
        loading: inspectorLoading,
        activeTab: inspectActiveTab,
        onSelectTab: setInspectActiveTab,
        onExit: exitInspector,
        backLabel: inspectBackLabel,
      }
      : {
        active: true,
        type: "shop",
        shop: visibleInspectorDetails?.shop || null,
        owner:
          visibleInspectorDetails?.owner ||
          visibleInspectorDetails?.shop?.owner ||
          null,
        ownerShops: visibleInspectorDetails?.ownerShops || [],
        loading: inspectorLoading,
        activeTab: inspectActiveTab,
        onSelectTab: setInspectActiveTab,
        onExit: exitInspector,
        backLabel: inspectBackLabel,
      }
    : null;

  const topbarTitle = isInspectMode
    ? activeInspectSection.label
    : activeSection.label;
  const topbarSubtitle = isInspectMode
    ? isDeliveryInspect
      ? `${visibleInspectorDetails?.deliveryBoy?.fullName || "Delivery Partner"
      } • ${activeInspectSection.description}`
      : `${visibleInspectorDetails?.shop?.name ||
      visibleInspectorDetails?.owner?.fullName ||
      "Restaurant"
      } • ${activeInspectSection.description}`
    : `${activeSection.description} • Vingo Master Control Center`;

  return (
    <div className="w-full min-h-screen flex bg-[#f8fafc] dark:bg-[black] text-slate-800 dark:text-zinc-100 transition-colors duration-200 font-sans">
      <AdminSidebar
        activeKey={activeTab}
        onSelectTab={(tabId) => {
          setActiveTab(tabId);
          setSearchQuery("");
          if (tabId === "shops") {
            setShopVerificationFilter("all");
          }
          if (tabId === "delivery") {
            setDeliveryVerificationFilter("all");
          }
        }}
        stats={stats}
        inspectContext={inspectContext}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col pb-16">
        <AdminTopbar
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          icon={ActiveSectionIcon}
          title={topbarTitle}
          subtitle={topbarSubtitle}
          badgeText={isInspectMode ? "Inspect A–Z" : "HQ Owner"}
          liveLabel="Live Real-time"
          leftExtra={
            isInspectMode ? (
              <motion.button
                type="button"
                whileHover={{ x: -2 }}
                whileTap={{ scale: 0.94 }}
                onClick={() => exitInspector()}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-100/90 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 hover:border-[#E23744]/50 text-slate-700 dark:text-zinc-300 flex items-center justify-center transition cursor-pointer shrink-0"
                title={inspectBackLabel}
                aria-label={inspectBackLabel}
              >
                <FiArrowLeft size={17} />
              </motion.button>
            ) : null
          }
          onRefresh={() => {
            fetchOverview();
            if (isInspectMode) {
              reloadInspector();
            } else {
              if (activeTab === "shops") fetchShops();
              if (activeTab === "delivery") fetchDeliveryBoys();
              if (activeTab === "orders") fetchOrders();
              if (activeTab === "menu") fetchMenuItems();
              if (activeTab === "users") fetchUsers();
            }
            glassToast("Dashboard data refreshed", "success");
          }}
          refreshing={refreshing}
          rightActions={
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => navigate("/vingo-earnings")}
              className="hidden sm:flex items-center gap-1.5 px-3.5 h-9 sm:h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-900/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 text-xs font-bold transition cursor-pointer"
            >
              <MdOutlineAccountBalanceWallet size={15} />
              <span>Treasury</span>
            </motion.button>
          }
        />

        {userData?.role !== "admin" && (
          <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30 border border-amber-200 dark:border-amber-800/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-amber-500 text-white shrink-0">
                  <FiAlertCircle size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                    You are viewing Vingo Owner page with role: "{userData?.role || "user"}"
                  </h4>
                  <p className="text-xs text-amber-700 dark:text-amber-300">
                    To unlock full master platform administration, click the button to claim Vingo Owner (Admin) access.
                  </p>
                </div>
              </div>
              <button
                onClick={handleClaimAdmin}
                className="px-4 py-2 bg-gradient-to-r from-[#E23744] to-rose-600 text-white font-bold text-xs rounded-xl shadow hover:shadow-md transition active:scale-95 cursor-pointer whitespace-nowrap"
              >
                👑 Claim Vingo Owner Access
              </button>
            </div>
          </div>
        )}

        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">

          {isInspectMode ? (
            isDeliveryInspect ? (
              <AdminDeliveryInspector
                key={currentInspectKey || "delivery-inspector"}
                loading={inspectorLoading}
                details={visibleInspectorDetails}
                activeTab={inspectActiveTab}
                onSelectTab={setInspectActiveTab}
                onBack={() => exitInspector()}
                backLabel={inspectBackLabel}
                onVerifyAction={handleVerifyDeliveryBoy}
                onToggleBoyOnline={handleToggleBoyOnline}
                actionLoading={verifyActionLoading}
              />
            ) : (
              <AdminShopInspector
                key={currentInspectKey || "inspector"}
                loading={inspectorLoading}
                details={visibleInspectorDetails}
                activeTab={inspectActiveTab}
                onSelectTab={setInspectActiveTab}
                onBack={() => exitInspector()}
                backLabel={inspectBackLabel}
                onVerifyAction={handleVerifyShop}
                onToggleShopStatus={handleToggleShopStatus}
                onToggleShopCod={handleToggleShopCod}
                onToggleShopGold={handleToggleShopGold}
                onUpdateShopGoldSettings={handleUpdateShopGoldSettings}
                platformCodEnabled={platformCodEnabled}
                onSelectShopId={openShopInspector}
                onToggleItemAvailability={handleToggleItemAvailability}
                onDeleteItem={handleDeleteItem}
                onUpdateOrderStatus={handleUpdateOrderStatus}
                actionLoading={verifyActionLoading}
              />
            )
          ) : (
            <>
              {activeTab === "overview" && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-6"
                >
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-gray-500 dark:text-zinc-400">
                          Gross GMV Revenue
                        </span>
                        <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                          <FiDollarSign size={18} />
                        </div>
                      </div>
                      <div className="mt-3">
                        <h3 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">
                          ₹{stats.totalRevenue?.toLocaleString()}
                        </h3>
                        <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                          Net Vingo Profit: ₹{stats.platformCommission?.toLocaleString()}
                        </p>
                      </div>
                    </div>

                    <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-gray-500 dark:text-zinc-400">
                          Total Platform Orders
                        </span>
                        <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-[#E23744] dark:text-rose-400">
                          <FiShoppingBag size={18} />
                        </div>
                      </div>
                      <div className="mt-3">
                        <h3 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">
                          {stats.totalOrders}
                        </h3>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[11px] text-blue-600 dark:text-blue-400 font-bold">
                            {stats.activeOrders} Active
                          </span>
                          <span className="text-gray-300 dark:text-zinc-700">•</span>
                          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                            {stats.deliveredOrders} Delivered
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-gray-500 dark:text-zinc-400">
                          Onboarded Restaurants
                        </span>
                        <div className="p-2 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400">
                          <MdStorefront size={18} />
                        </div>
                      </div>
                      <div className="mt-3">
                        <h3 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">
                          {stats.totalShops}
                        </h3>
                        <p className="text-[11px] text-orange-600 dark:text-orange-400 font-semibold mt-1">
                          {shops.length > 0
                            ? shops.filter((s) => getAdminShopStatusMeta(s).isCurrentlyOpen)
                              .length
                            : stats.openShops}{" "}
                          Open • {stats.pendingVerificationShops || 0} Pending Review
                        </p>
                      </div>
                    </div>

                    <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-gray-500 dark:text-zinc-400">
                          Delivery Fleet
                        </span>
                        <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
                          <FaMotorcycle size={18} />
                        </div>
                      </div>
                      <div className="mt-3">
                        <h3 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">
                          {stats.totalDeliveryBoys}
                        </h3>
                        <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold mt-1">
                          {stats.onlineDeliveryBoys} On Duty •{" "}
                          {stats.pendingVerificationDeliveryBoys || 0} Pending Review
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h4 className="font-bold text-sm text-gray-900 dark:text-white">
                        Vingo Quick Controls
                      </h4>
                      <p className="text-xs text-gray-500 dark:text-zinc-400">
                        Fast management shortcuts for immediate platform interventions
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <div
                        role="group"
                        aria-label="Global Cash on Delivery toggle"
                        className="inline-flex items-center rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-100 dark:bg-zinc-800 p-0.5"
                      >
                        <span className="px-2.5 text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-zinc-300">
                          Global COD
                        </span>
                        <button
                          type="button"
                          disabled={togglingPlatformCod}
                          onClick={() => handleTogglePlatformCod(true)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${platformCodEnabled
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "text-slate-600 dark:text-zinc-400 hover:text-emerald-600"
                            }`}
                        >
                          ON
                        </button>
                        <button
                          type="button"
                          disabled={togglingPlatformCod}
                          onClick={() => handleTogglePlatformCod(false)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${!platformCodEnabled
                            ? "bg-amber-600 text-white shadow-xs"
                            : "text-slate-600 dark:text-zinc-400 hover:text-amber-600"
                            }`}
                        >
                          OFF
                        </button>
                      </div>
                      <button
                        onClick={() => {
                          setActiveTab("menu");
                          setShowAddItemModal(true);
                        }}
                        className="px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-[#E23744] dark:text-rose-400 border border-rose-200 dark:border-rose-900/40 text-xs font-bold flex items-center gap-1.5 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition cursor-pointer"
                      >
                        <FiPlus size={15} /> Add Dish to Any Shop
                      </button>
                      <button
                        onClick={() => setActiveTab("orders")}
                        className="px-4 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900/40 text-xs font-bold flex items-center gap-1.5 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition cursor-pointer"
                      >
                        <FiShoppingBag size={15} /> Inspect Live Orders
                      </button>
                      <button
                        onClick={() => {
                          setShopVerificationFilter("all");
                          setActiveTab("shops");
                        }}
                        className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-zinc-300 text-xs font-bold flex items-center gap-1.5 hover:bg-gray-200 dark:hover:bg-zinc-700 transition cursor-pointer"
                      >
                        <MdStorefront size={15} /> Show All Shops
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm space-y-4">
                      <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-zinc-800">
                        <div>
                          <h4 className="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
                            Recent Incoming Orders
                          </h4>
                          <p className="text-xs text-gray-400">Live platform orders updated automatically</p>
                        </div>
                        <button
                          onClick={() => setActiveTab("orders")}
                          className="text-xs font-bold text-[#E23744] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          View All Orders <FiChevronRight />
                        </button>
                      </div>

                      <div className="space-y-3">
                        {recentOrders.length > 0 ? (
                          recentOrders.map((ord) => {
                            const shopOrder = ord.shopOrders?.[0];
                            const status = ord.orderStatus || shopOrder?.status || "pending";
                            return (
                              <div
                                key={ord._id}
                                className="p-3.5 rounded-xl border border-gray-100 dark:border-zinc-800 hover:border-gray-200 dark:hover:border-zinc-700 bg-gray-50/50 dark:bg-zinc-800/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 transition"
                              >
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-[#E23744] flex items-center justify-center font-black text-xs shrink-0">
                                    #{ord._id?.slice(-4).toUpperCase()}
                                  </div>
                                  <div>
                                    <p className="text-xs font-bold text-gray-900 dark:text-white">
                                      {ord.user?.fullName || "Guest Customer"}
                                    </p>
                                    <p className="text-[11px] text-gray-500 dark:text-zinc-400">
                                      {shopOrder?.shop?.name || "Restaurant"} • {ord.deliveryAddress?.city || "Local"}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                                  <div className="text-right">
                                    <span className="text-xs font-black text-gray-900 dark:text-white">
                                      ₹{ord.totalAmount}
                                    </span>
                                    <p className="text-[10px] text-gray-400 uppercase">
                                      {ord.paymentMethod || "COD"}
                                    </p>
                                  </div>

                                  <span
                                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${status === "delivered"
                                      ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 border border-emerald-200 dark:border-emerald-900/40"
                                      : status === "cancelled"
                                        ? "bg-rose-50 dark:bg-rose-950/40 text-rose-600 border border-rose-200 dark:border-rose-900/40"
                                        : "bg-amber-50 dark:bg-amber-950/40 text-amber-600 border border-amber-200 dark:border-amber-900/40"
                                      }`}
                                  >
                                    {status}
                                  </span>
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <p className="text-center py-8 text-xs text-gray-400">No orders placed yet</p>
                        )}
                      </div>
                    </div>

                    <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm space-y-4">
                      <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-zinc-800">
                        <h4 className="font-bold text-sm text-gray-900 dark:text-white">
                          Active Restaurants
                        </h4>
                        <button
                          onClick={() => {
                            setShopVerificationFilter("all");
                            setActiveTab("shops");
                          }}
                          className="text-xs font-bold text-[#E23744] hover:underline cursor-pointer"
                        >
                          View All
                        </button>
                      </div>

                      <div className="space-y-3">
                        {recentShops.length > 0 ? (
                          recentShops.map((shop) => {
                            const statusMeta = getAdminShopStatusMeta(shop);
                            return (
                              <div
                                key={shop._id}
                                onClick={() => openShopInspector(shop._id)}
                                className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-gray-100 dark:border-zinc-800 hover:bg-gray-50 dark:hover:bg-zinc-800/40 transition cursor-pointer"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <img
                                    src={shop.image}
                                    alt={shop.name}
                                    className="w-10 h-10 rounded-xl object-cover bg-gray-100 dark:bg-zinc-800 shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-gray-900 dark:text-white truncate max-w-[140px]">
                                      {shop.name}
                                    </p>
                                    <p className="text-[10px] text-gray-400 truncate max-w-[165px]">
                                      {shop.city} • {statusMeta.timing.formattedOpen} –{" "}
                                      {statusMeta.timing.formattedClose}
                                    </p>
                                  </div>
                                </div>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${statusMeta.badgeClass}`}
                                >
                                  {statusMeta.shortLabel}
                                </span>
                              </div>
                            );
                          })
                        ) : (
                          <p className="text-center py-8 text-xs text-gray-400">No restaurants onboarded</p>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === "orders" && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-4"
                >
                  <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="relative w-full md:w-80">
                      <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search by Order ID, Customer, or Shop..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl text-xs sm:text-sm text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                      />
                    </div>

                    <div className="flex overflow-x-auto scrollbar-hide gap-1.5 w-full md:w-auto">
                      {["all", "pending", "accepted", "preparing", "out for delivery", "delivered", "cancelled"].map(
                        (st) => (
                          <button
                            key={st}
                            onClick={() => setOrderStatusFilter(st)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize whitespace-nowrap cursor-pointer transition ${orderStatusFilter === st
                              ? "bg-[#E23744] text-white shadow-sm"
                              : "bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-400 hover:bg-gray-200 dark:hover:bg-zinc-700"
                              }`}
                          >
                            {st}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead className="bg-gray-50 dark:bg-zinc-800/60 text-gray-500 dark:text-zinc-400 uppercase text-[10px] font-black border-b border-gray-100 dark:border-zinc-800">
                          <tr>
                            <th className="px-5 py-3.5">Order ID</th>
                            <th className="px-5 py-3.5">Customer</th>
                            <th className="px-5 py-3.5">Restaurant</th>
                            <th className="px-5 py-3.5">Delivery Partner</th>
                            <th className="px-5 py-3.5">Total & Payment</th>
                            <th className="px-5 py-3.5">Status Override</th>
                            <th className="px-5 py-3.5 text-right">Details</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-zinc-800">
                          {allOrders.length > 0 ? (
                            allOrders.map((ord) => {
                              const shopOrder = ord.shopOrders?.[0];
                              const currentSt = ord.orderStatus || shopOrder?.status || "pending";
                              const boy = shopOrder?.assignDeliveryBoy;

                              return (
                                <tr
                                  key={ord._id}
                                  className="hover:bg-gray-50/80 dark:hover:bg-zinc-800/40 transition"
                                >
                                  <td className="px-5 py-4 font-mono font-bold text-gray-900 dark:text-white">
                                    #{ord._id?.slice(-6).toUpperCase()}
                                    <p className="font-sans font-normal text-[10px] text-gray-400">
                                      {ord.createdAt ? new Date(ord.createdAt).toLocaleDateString() : ""}
                                    </p>
                                  </td>

                                  <td className="px-5 py-4">
                                    <p className="font-bold text-gray-800 dark:text-zinc-100">
                                      {ord.deliveryAddress?.receiverName || ord.user?.fullName || "Guest"}
                                    </p>
                                    <p className="text-[11px] text-gray-400">
                                      +91 {ord.deliveryAddress?.mobileNumber || ord.user?.mobile || "N/A"}
                                    </p>
                                    <p className="text-[10px] text-gray-400 truncate max-w-[140px]">
                                      {ord.deliveryAddress?.streetArea || ord.deliveryAddress?.city}
                                    </p>
                                  </td>

                                  <td className="px-5 py-4">
                                    <p className="font-bold text-gray-800 dark:text-zinc-100">
                                      {shopOrder?.shop?.name || "Restaurant"}
                                    </p>
                                    <p className="text-[11px] text-gray-400">
                                      {shopOrder?.shop?.city || ""}
                                    </p>
                                  </td>

                                  <td className="px-5 py-4">
                                    {boy ? (
                                      <div>
                                        <p className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                                          <MdOutlineDeliveryDining size={14} />
                                          {boy.fullName || boy.name}
                                        </p>
                                        <p className="text-[11px] text-gray-400">
                                          +91 {boy.mobile || "N/A"}
                                        </p>
                                      </div>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-600 border border-amber-200 dark:border-amber-800/40">
                                        Not Assigned
                                      </span>
                                    )}
                                  </td>

                                  <td className="px-5 py-4">
                                    <span className="font-black text-gray-900 dark:text-white">
                                      ₹{ord.totalAmount}
                                    </span>
                                    <div className="flex items-center gap-1 mt-0.5">
                                      <span className="text-[10px] uppercase font-bold text-gray-400">
                                        {ord.paymentMethod || "COD"}
                                      </span>
                                      <span className="text-gray-300 dark:text-zinc-700">•</span>
                                      <span
                                        className={`text-[10px] font-bold capitalize ${ord.paymentStatus === "paid" ? "text-emerald-600" : "text-amber-500"
                                          }`}
                                      >
                                        {ord.paymentStatus || "Pending"}
                                      </span>
                                    </div>
                                  </td>

                                  <td className="px-5 py-4">
                                    <select
                                      value={currentSt}
                                      onChange={(e) => handleUpdateOrderStatus(ord._id, e.target.value)}
                                      className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-bold capitalize text-gray-800 dark:text-zinc-200 focus:outline-none cursor-pointer"
                                    >
                                      <option value="pending">Pending</option>
                                      <option value="accepted">Accepted</option>
                                      <option value="preparing">Preparing</option>
                                      <option value="out for delivery">Out for Delivery</option>
                                      <option value="delivered">Delivered</option>
                                      <option value="cancelled">Cancelled</option>
                                    </select>
                                  </td>

                                  <td className="px-5 py-4 text-right">
                                    <button
                                      onClick={() => navigate(`/track-order/${ord._id}`)}
                                      className="p-2 rounded-xl bg-gray-100 dark:bg-zinc-800 hover:bg-[#E23744] hover:text-white text-gray-600 dark:text-zinc-300 transition cursor-pointer"
                                      title="Open Live Order Tracking"
                                    >
                                      <FiEye size={15} />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          ) : (
                            <tr>
                              <td colSpan={7} className="py-12 text-center text-gray-400">
                                No orders matching current filter
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === "shops" && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-4"
                >
                  <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
                    <div className="relative w-full lg:w-80">
                      <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search by restaurant, city, owner, FSSAI, PAN..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl text-xs sm:text-sm text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 justify-between">
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { id: "all", label: `Show All Shops (${shops.length})` },
                          {
                            id: "under_review",
                            label: `Pending (${shops.filter((s) => s.onboardingStatus === "under_review").length})`,
                          },
                          {
                            id: "verified",
                            label: `Verified (${shops.filter((s) => !["draft", "under_review", "rejected"].includes(s.onboardingStatus)).length})`,
                          },
                          {
                            id: "rejected",
                            label: `Rejected (${shops.filter((s) => s.onboardingStatus === "rejected").length})`,
                          },
                        ].map((pill) => (
                          <button
                            key={pill.id}
                            type="button"
                            onClick={() => setShopVerificationFilter(pill.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${shopVerificationFilter === pill.id
                              ? "bg-[#E23744] text-white shadow-xs"
                              : "bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-zinc-700"
                              }`}
                          >
                            {pill.label}
                          </button>
                        ))}
                      </div>
                      <div
                        role="group"
                        aria-label="Platform Cash on Delivery toggle"
                        className="inline-flex items-center rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-100 dark:bg-zinc-800 p-0.5"
                      >
                        <span className="px-2.5 text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-zinc-300">
                          Platform COD
                        </span>
                        <button
                          type="button"
                          disabled={togglingPlatformCod}
                          onClick={() => handleTogglePlatformCod(true)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition cursor-pointer ${platformCodEnabled
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "text-slate-600 dark:text-zinc-400 hover:text-emerald-600"
                            }`}
                        >
                          ON
                        </button>
                        <button
                          type="button"
                          disabled={togglingPlatformCod}
                          onClick={() => handleTogglePlatformCod(false)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition cursor-pointer ${!platformCodEnabled
                            ? "bg-amber-600 text-white shadow-xs"
                            : "text-slate-600 dark:text-zinc-400 hover:text-amber-600"
                            }`}
                        >
                          OFF
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredShops.length > 0 ? (
                      filteredShops.map((shop) => {
                        const isVerified = !["draft", "under_review", "rejected"].includes(
                          shop.onboardingStatus
                        );
                        const isRejected = shop.onboardingStatus === "rejected";
                        const statusMeta = getAdminShopStatusMeta(shop);
                        return (
                          <div
                            key={shop._id}
                            className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col justify-between space-y-4"
                          >
                            <div className="flex items-start gap-3.5">
                              <img
                                src={shop.image}
                                alt={shop.name}
                                className="w-16 h-16 rounded-2xl object-cover bg-gray-100 dark:bg-zinc-800 shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <h4 className="font-bold text-sm text-gray-900 dark:text-white truncate">
                                    {shop.name}
                                  </h4>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${statusMeta.badgeClass}`}
                                  >
                                    {statusMeta.verifiedLabel}
                                  </span>
                                </div>
                                <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5 truncate">
                                  {[shop.outletName, shop.city, shop.state]
                                    .filter(Boolean)
                                    .join(", ")}
                                </p>
                                <p className="text-[11px] text-gray-400 truncate mt-0.5">
                                  {shop.address}
                                </p>
                                <p className="text-[11px] font-semibold text-gray-500 dark:text-zinc-400 truncate mt-1 flex items-center gap-1 tabular-nums">
                                  <FiClock
                                    size={11}
                                    className={
                                      statusMeta.isCurrentlyOpen
                                        ? "text-emerald-500 shrink-0"
                                        : "text-rose-500 shrink-0"
                                    }
                                  />
                                  <span className="truncate">
                                    {statusMeta.timingLabel}
                                  </span>
                                </p>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2 text-center text-[11px] bg-gray-50 dark:bg-zinc-800/50 rounded-xl p-2 border border-gray-100 dark:border-zinc-800">
                              <div>
                                <span className="text-gray-400 block text-[10px]">Menu</span>
                                <span className="font-black text-gray-900 dark:text-white">
                                  {shop.items?.length || 0}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-400 block text-[10px]">Orders</span>
                                <span className="font-black text-gray-900 dark:text-white">
                                  {shop.orderStats?.totalOrders || 0}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-400 block text-[10px]">Payout</span>
                                <span className="font-black text-emerald-600 dark:text-emerald-400">
                                  ₹{(shop.orderStats?.netPayout || 0).toLocaleString()}
                                </span>
                              </div>
                            </div>

                            <div className="p-3 rounded-xl bg-gray-50 dark:bg-zinc-800/40 text-xs space-y-1">
                              <p className="text-gray-500 dark:text-zinc-400 font-medium">
                                Owner:{" "}
                                <span className="font-bold text-gray-800 dark:text-zinc-200">
                                  {shop.owner?.fullName || "N/A"}
                                </span>
                              </p>
                              <p className="text-gray-500 dark:text-zinc-400 truncate">
                                FSSAI:{" "}
                                <span className="font-semibold text-gray-800 dark:text-zinc-200 tabular-nums">
                                  {shop.fssaiNumber || "—"}
                                </span>{" "}
                                • PAN:{" "}
                                <span className="font-semibold text-gray-800 dark:text-zinc-200 tabular-nums">
                                  {shop.panNumber || "—"}
                                </span>
                              </p>
                              <p className="text-gray-500 dark:text-zinc-400 truncate">
                                Bank:{" "}
                                <span className="font-semibold text-gray-800 dark:text-zinc-200 tabular-nums">
                                  {shop.bankDetails?.accountNumber
                                    ? `${shop.bankDetails.ifscCode || ""} (••${shop.bankDetails.accountNumber.slice(-4)})`
                                    : "Not provided"}
                                </span>
                              </p>
                            </div>

                            <div className="pt-2 border-t border-gray-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openShopInspector(shop._id)}
                                  className="px-3 py-1.5 rounded-xl bg-gray-900 dark:bg-zinc-800 text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                                >
                                  <FiEye size={13} />
                                  <span>Inspect A–Z</span>
                                </button>
                                {!isVerified && (
                                  <button
                                    type="button"
                                    onClick={() => handleVerifyShop(shop._id, "verify")}
                                    className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                                    title="Verify & Go Live"
                                  >
                                    <FiCheckCircle size={13} />
                                    <span>Verify</span>
                                  </button>
                                )}
                                {!isVerified && !isRejected && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleVerifyShop(
                                        shop._id,
                                        "reject",
                                        "Verification rejected by Admin."
                                      )
                                    }
                                    className="p-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100 cursor-pointer"
                                    title="Reject Verification"
                                  >
                                    <FiXCircle size={14} />
                                  </button>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleToggleShopGold(shop)}
                                  title="Toggle Vingo Gold Partner status for this shop"
                                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer inline-flex items-center gap-1 ${shop.isGoldPartner !== false
                                    ? "bg-amber-100 dark:bg-zinc-950 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-400/50"
                                    : "bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400"
                                    }`}
                                >
                                  <FaCrown size={11} className="text-amber-500" />
                                  <span>{shop.isGoldPartner !== false ? `${shop.goldExtraDiscountPercent ?? 10}%` : "OFF"}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleShopCod(shop)}
                                  title={
                                    platformCodEnabled
                                      ? "Toggle Cash on Delivery for this shop"
                                      : "Global COD is OFF by Admin; toggling updates shop preference"
                                  }
                                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${shop.isCodEnabled !== false
                                    ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100"
                                    : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 hover:bg-amber-100"
                                    }`}
                                >
                                  {shop.isCodEnabled !== false ? "COD ON" : "COD OFF"}
                                </button>
                                {isVerified && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleShopStatus(shop)}
                                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${shop.isOpen
                                      ? "bg-amber-50 dark:bg-amber-950/40 text-amber-600 hover:bg-amber-100"
                                      : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-100"
                                      }`}
                                  >
                                    {shop.isOpen ? "Force Close" : "Mark Open"}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteShop(shop._id)}
                                  className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-[#E23744] hover:bg-rose-100 dark:hover:bg-rose-900/40 transition cursor-pointer"
                                  title="Delete Restaurant"
                                >
                                  <FiTrash2 size={15} />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <p className="col-span-full py-16 text-center text-gray-400">
                        No restaurants found
                      </p>
                    )}
                  </div>
                </motion.div>
              )}

              {activeTab === "delivery" && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-4"
                >
                  <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
                    <div className="relative w-full lg:w-80">
                      <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search riders by name, phone, plate, Aadhaar, PAN, zone..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl text-xs sm:text-sm text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { id: "all", label: `All Riders (${deliveryBoys.length})` },
                        {
                          id: "under_review",
                          label: `Pending Review (${deliveryBoys.filter((b) => b.deliveryOnboardingStatus === "under_review").length})`,
                        },
                        {
                          id: "verified",
                          label: `Verified (${deliveryBoys.filter((b) => b.deliveryOnboardingStatus === "verified").length})`,
                        },
                        {
                          id: "not_submitted",
                          label: `Not Submitted (${deliveryBoys.filter((b) => !b.deliveryOnboardingStatus || b.deliveryOnboardingStatus === "not_submitted").length})`,
                        },
                        {
                          id: "rejected",
                          label: `Rejected (${deliveryBoys.filter((b) => b.deliveryOnboardingStatus === "rejected").length})`,
                        },
                      ].map((pill) => (
                        <button
                          key={pill.id}
                          type="button"
                          onClick={() => setDeliveryVerificationFilter(pill.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${deliveryVerificationFilter === pill.id
                            ? "bg-[#E23744] text-white shadow-xs"
                            : "bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-zinc-700"
                            }`}
                        >
                          {pill.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredDeliveryBoys.length > 0 ? (
                      filteredDeliveryBoys.map((boy) => {
                        const coordinates = boy.location?.coordinates;
                        const hasCoordinates =
                          Array.isArray(coordinates) &&
                          coordinates.length === 2 &&
                          (Number(coordinates[0]) !== 0 || Number(coordinates[1]) !== 0);
                        const status =
                          boy.deliveryOnboardingStatus || "not_submitted";
                        const isVerified = status === "verified";
                        const isRejected = status === "rejected";
                        const avatarUrl =
                          boy.deliveryDocuments?.profilePhoto || boy.profilePic;
                        const onDuty = boy.isOnline && boy.isDutyOnline !== false;
                        const docs = boy.deliveryDocuments || {};
                        const docCount = [
                          docs.profilePhoto,
                          docs.aadhaarFrontDoc,
                          docs.aadhaarBackDoc,
                          docs.panDoc,
                          docs.drivingLicenseDoc,
                          docs.vehicleRcDoc,
                          docs.vehiclePhotoDoc,
                          docs.bankDoc,
                          docs.policeVerificationDoc,
                        ].filter(Boolean).length;

                        const verificationBadgeClass =
                          status === "verified"
                            ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                            : status === "under_review"
                              ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"
                              : status === "rejected" || status === "suspended"
                                ? "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300"
                                : "bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400";

                        const verificationBadgeLabel =
                          status === "verified"
                            ? onDuty
                              ? "Verified • On Duty"
                              : "Verified • Off Duty"
                            : status === "under_review"
                              ? "Pending Review"
                              : status === "rejected"
                                ? "Rejected"
                                : status === "suspended"
                                  ? "Suspended"
                                  : "KYC Pending";

                        return (
                          <div
                            key={boy._id}
                            className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col justify-between space-y-4"
                          >
                            <div className="flex items-start gap-3.5">
                              {avatarUrl ? (
                                <img
                                  src={avatarUrl}
                                  alt={boy.fullName}
                                  className="w-12 h-12 rounded-2xl object-cover bg-gray-100 dark:bg-zinc-800 shrink-0"
                                />
                              ) : (
                                <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-black text-base shrink-0">
                                  {boy.fullName ? boy.fullName[0].toUpperCase() : "D"}
                                </div>
                              )}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <h4 className="font-bold text-sm text-gray-900 dark:text-white truncate">
                                    {boy.fullName || boy.name}
                                  </h4>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${verificationBadgeClass}`}
                                  >
                                    {verificationBadgeLabel}
                                  </span>
                                </div>
                                <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5 truncate">
                                  +91 {boy.mobile || "N/A"}
                                  {boy.city ? ` • ${boy.city}` : ""}
                                </p>
                                <p className="text-[11px] text-gray-400 uppercase font-semibold truncate">
                                  {boy.vehicleType || "Vehicle"}:{" "}
                                  {boy.vehicleNumber || "Not submitted"}
                                </p>
                              </div>
                            </div>

                            <div className="p-3 rounded-xl bg-gray-50 dark:bg-zinc-800/40 text-[11px] space-y-1.5">
                              <div className="flex justify-between items-center">
                                <span className="text-gray-500 dark:text-zinc-400">
                                  Aadhaar / PAN:
                                </span>
                                <span className="font-bold text-gray-800 dark:text-zinc-200 tabular-nums">
                                  {boy.aadhaarNumber
                                    ? `••••${boy.aadhaarNumber.slice(-4)}`
                                    : "—"}{" "}
                                  • {boy.panNumber || "—"}
                                </span>
                              </div>
                              <div className="flex justify-between items-center">
                                <span className="text-gray-500 dark:text-zinc-400">
                                  Delivered / Docs:
                                </span>
                                <span className="font-bold text-emerald-600">
                                  {boy.completedOrdersCount || 0} orders • {docCount}/9 docs
                                </span>
                              </div>
                              {boy.bankDetails?.accountNumber && (
                                <div className="flex justify-between items-center">
                                  <span className="text-gray-500 dark:text-zinc-400">
                                    Bank Payout:
                                  </span>
                                  <span className="font-bold text-gray-700 dark:text-zinc-200 tabular-nums">
                                    {boy.bankDetails.ifscCode || ""} (••
                                    {boy.bankDetails.accountNumber.slice(-4)})
                                  </span>
                                </div>
                              )}
                              {hasCoordinates && (
                                <div className="flex justify-between items-center">
                                  <span className="text-gray-400">GPS Hub:</span>
                                  <span className="text-gray-600 dark:text-zinc-300 font-mono">
                                    {coordinates[1]?.toFixed(3)},{" "}
                                    {coordinates[0]?.toFixed(3)}
                                  </span>
                                </div>
                              )}
                              {boy.activeAssignment && (
                                <div className="pt-1 border-t border-gray-200 dark:border-zinc-700 text-indigo-600 dark:text-indigo-400 font-bold">
                                  Active:{" "}
                                  {boy.activeAssignment.shop?.name ||
                                    "Order in transit"}
                                </div>
                              )}
                            </div>

                            <div className="pt-2 border-t border-gray-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openDeliveryInspector(boy._id)}
                                  className="px-3 py-1.5 rounded-xl bg-gray-900 dark:bg-zinc-800 text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                                >
                                  <FiEye size={13} />
                                  <span>Inspect A–Z</span>
                                </button>

                                {!isVerified && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleVerifyDeliveryBoy(boy._id, "verify")
                                    }
                                    className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                                    title="Verify Delivery Partner"
                                  >
                                    <FiCheckCircle size={13} />
                                    <span>Verify</span>
                                  </button>
                                )}

                                {!isVerified &&
                                  !isRejected &&
                                  status !== "not_submitted" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleVerifyDeliveryBoy(
                                          boy._id,
                                          "reject",
                                          "Verification rejected by Admin."
                                        )
                                      }
                                      className="p-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 hover:bg-rose-100 cursor-pointer"
                                      title="Reject KYC"
                                    >
                                      <FiXCircle size={14} />
                                    </button>
                                  )}
                              </div>

                              <div className="flex items-center gap-1.5">
                                {isVerified && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleBoyOnline(boy)}
                                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${boy.isOnline
                                      ? "bg-amber-50 dark:bg-amber-950/40 text-amber-600 hover:bg-amber-100"
                                      : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 hover:bg-emerald-100"
                                      }`}
                                  >
                                    {boy.isOnline ? "Force Offline" : "Set Online"}
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleDeleteDeliveryBoy(boy._id)}
                                  className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-[#E23744] hover:bg-rose-100 dark:hover:bg-rose-900/40 transition cursor-pointer"
                                  title="Remove Delivery Partner"
                                >
                                  <FiTrash2 size={15} />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <p className="col-span-full py-16 text-center text-gray-400">
                        No delivery partners found matching filter
                      </p>
                    )}
                  </div>
                </motion.div>
              )}

              {activeTab === "menu" && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-4"
                >
                  <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="relative w-full md:w-80">
                      <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search dishes, restaurant, category..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl text-xs sm:text-sm text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                      />
                    </div>

                    <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
                      <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-bold text-gray-700 dark:text-zinc-300"
                      >
                        <option value="all">All Categories</option>
                        <option value="Pizza">Pizza</option>
                        <option value="Burger">Burger</option>
                        <option value="Biryani">Biryani</option>
                        <option value="Chinese">Chinese</option>
                        <option value="Fast Food">Fast Food</option>
                        <option value="Dessert">Dessert</option>
                        <option value="Drinks">Drinks</option>
                      </select>

                      <button
                        onClick={() => setShowAddItemModal(true)}
                        className="px-4 py-2 bg-[#E23744] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow hover:bg-rose-700 transition cursor-pointer"
                      >
                        <FiPlus size={15} /> Add New Dish
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {filteredMenuItems.length > 0 ? (
                      filteredMenuItems.map((item) => (
                        <div
                          key={item._id}
                          className="rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm overflow-hidden flex flex-col justify-between"
                        >
                          <div>
                            <div className="relative h-36 bg-gray-100 dark:bg-zinc-800">
                              <img
                                src={item.image}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                              <span
                                className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[10px] font-black uppercase shadow ${item.type === "Veg"
                                  ? "bg-green-600 text-white"
                                  : "bg-red-600 text-white"
                                  }`}
                              >
                                {item.type || "Veg"}
                              </span>

                              <span
                                className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold shadow ${item.isAvailable
                                  ? "bg-emerald-500 text-white"
                                  : "bg-rose-500 text-white"
                                  }`}
                              >
                                {item.isAvailable ? "In Stock" : "Unavailable"}
                              </span>
                            </div>

                            <div className="p-3.5 space-y-1">
                              <div className="flex items-center justify-between">
                                <h4 className="font-bold text-sm text-gray-900 dark:text-white truncate">
                                  {item.name}
                                </h4>
                                <span className="font-black text-sm text-[#E23744]">
                                  ₹{item.price}
                                </span>
                              </div>
                              <p className="text-[11px] text-gray-400 font-medium">
                                {item.shop?.name || "Restaurant"} • {item.category}
                              </p>
                            </div>
                          </div>

                          <div className="p-3 border-t border-gray-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                            <button
                              onClick={() => handleToggleItemAvailability(item)}
                              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${item.isAvailable
                                ? "bg-rose-50 dark:bg-rose-950/40 text-[#E23744]"
                                : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600"
                                }`}
                            >
                              {item.isAvailable ? "Make Out of Stock" : "Make Available"}
                            </button>

                            <button
                              onClick={() => handleDeleteItem(item._id)}
                              className="p-2 rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400 hover:text-red-600 transition cursor-pointer"
                              title="Delete Dish"
                            >
                              <FiTrash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="col-span-full py-16 text-center text-gray-400">
                        No dishes found
                      </p>
                    )}
                  </div>
                </motion.div>
              )}

              {activeTab === "users" && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-4"
                >
                  <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="relative w-full md:w-80">
                      <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        placeholder="Search user by name, email, phone..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl text-xs sm:text-sm text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-gray-400">Filter Role:</span>
                      {["all", "user", "owner", "deliveryBoy", "admin"].map((r) => (
                        <button
                          key={r}
                          onClick={() => setUserRoleFilter(r)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize cursor-pointer transition ${userRoleFilter === r
                            ? "bg-[#E23744] text-white shadow-sm"
                            : "bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-400 hover:bg-gray-200 dark:hover:bg-zinc-700"
                            }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead className="bg-gray-50 dark:bg-zinc-800/60 text-gray-500 dark:text-zinc-400 uppercase text-[10px] font-black border-b border-gray-100 dark:border-zinc-800">
                          <tr>
                            <th className="px-5 py-3.5">User</th>
                            <th className="px-5 py-3.5">Email</th>
                            <th className="px-5 py-3.5">Mobile</th>
                            <th className="px-5 py-3.5">Orders Placed</th>
                            <th className="px-5 py-3.5">Role Switcher</th>
                            <th className="px-5 py-3.5 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-zinc-800">
                          {filteredUsers.length > 0 ? (
                            filteredUsers.map((u) => (
                              <tr
                                key={u._id}
                                className="hover:bg-gray-50/80 dark:hover:bg-zinc-800/40 transition"
                              >
                                <td className="px-5 py-4">
                                  <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-full bg-rose-50 dark:bg-rose-950/40 text-[#E23744] flex items-center justify-center font-black text-xs">
                                      {u.fullName ? u.fullName[0].toUpperCase() : "U"}
                                    </div>
                                    <div>
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <p className="font-bold text-gray-800 dark:text-zinc-100">
                                          {u.fullName}
                                        </p>
                                        {u.goldMembership?.isActive &&
                                          u.goldMembership?.expiresAt &&
                                          new Date(u.goldMembership.expiresAt) > new Date() ? (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-zinc-950 text-[10px] font-black uppercase">
                                            <FaCrown size={9} /> Gold
                                          </span>
                                        ) : u.goldMembership?.status === "expired" ||
                                          u.goldMembership?.status === "cancelled" ? (
                                          <span className="px-2 py-0.5 rounded-full bg-gray-200 dark:bg-zinc-700 text-gray-600 dark:text-zinc-300 text-[10px] font-bold uppercase">
                                            Gold {u.goldMembership.status}
                                          </span>
                                        ) : null}
                                      </div>
                                      <span className="text-[10px] text-gray-400">
                                        Joined {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : ""}
                                      </span>
                                    </div>
                                  </div>
                                </td>

                                <td className="px-5 py-4 text-gray-600 dark:text-zinc-300">
                                  {u.email}
                                </td>

                                <td className="px-5 py-4 text-gray-600 dark:text-zinc-300">
                                  {u.mobile ? `+91 ${u.mobile}` : "Not provided"}
                                </td>

                                <td className="px-5 py-4 font-bold text-gray-800 dark:text-zinc-200">
                                  {u.orderCount || 0}
                                </td>

                                <td className="px-5 py-4">
                                  <select
                                    value={u.role || "user"}
                                    onChange={(e) => handleUpdateUserRole(u._id, e.target.value)}
                                    className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-bold capitalize text-gray-800 dark:text-zinc-200 focus:outline-none cursor-pointer"
                                  >
                                    <option value="user">Customer (User)</option>
                                    <option value="owner">Restaurant Owner</option>
                                    <option value="deliveryBoy">Delivery Partner</option>
                                    <option value="admin">Platform Owner (Admin)</option>
                                  </select>
                                </td>

                                <td className="px-5 py-4 text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    {u.role === "owner" && (
                                      <button
                                        type="button"
                                        onClick={() => openOwnerInspector(u._id)}
                                        className="px-2.5 py-1.5 rounded-xl bg-gray-900 dark:bg-zinc-800 text-white text-[11px] font-bold hover:opacity-90 transition cursor-pointer inline-flex items-center gap-1"
                                        title="Inspect Owner Shops, Menu, Bank & Orders"
                                      >
                                        <FiEye size={13} />
                                        <span>Inspect</span>
                                      </button>
                                    )}
                                    {u.role === "deliveryBoy" && (
                                      <button
                                        type="button"
                                        onClick={() => openDeliveryInspector(u._id)}
                                        className="px-2.5 py-1.5 rounded-xl bg-gray-900 dark:bg-zinc-800 text-white text-[11px] font-bold hover:opacity-90 transition cursor-pointer inline-flex items-center gap-1"
                                        title="Inspect Delivery Partner KYC, Vehicle & Trips"
                                      >
                                        <FiEye size={13} />
                                        <span>Inspect</span>
                                      </button>
                                    )}
                                    <button
                                      onClick={() => handleDeleteUser(u._id)}
                                      className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-[#E23744] hover:bg-rose-100 dark:hover:bg-rose-900/40 transition cursor-pointer"
                                      title="Delete User"
                                    >
                                      <FiTrash2 size={15} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={6} className="py-12 text-center text-gray-400">
                                No users found
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === "coupons" && (
                <AdminCouponsTab shops={shops} />
              )}

              {activeTab === "gold" && (
                <AdminGoldTab />
              )}
            </>
          )}
        </div>

        {showAddItemModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-lg bg-white dark:bg-zinc-900 rounded-3xl p-6 shadow-2xl border border-gray-100 dark:border-zinc-800 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-zinc-800">
                <h3 className="font-bold text-base text-gray-900 dark:text-white flex items-center gap-2">
                  <FiPlus className="text-[#E23744]" /> Add Dish to Restaurant Menu
                </h3>
                <button
                  onClick={() => setShowAddItemModal(false)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleAddItem} className="space-y-3.5 text-xs sm:text-sm">
                <div>
                  <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                    Select Restaurant *
                  </label>
                  <select
                    required
                    value={newItemData.shopId}
                    onChange={(e) => setNewItemData({ ...newItemData, shopId: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                  >
                    <option value="">Select a Restaurant</option>
                    {shops.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name} ({s.city})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                    Dish Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Butter Chicken Pizza"
                    value={newItemData.name}
                    onChange={(e) => setNewItemData({ ...newItemData, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                      Price (₹) *
                    </label>
                    <input
                      type="number"
                      required
                      placeholder="299"
                      value={newItemData.price}
                      onChange={(e) => setNewItemData({ ...newItemData, price: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                      Original Price (₹)
                    </label>
                    <input
                      type="number"
                      placeholder="349"
                      value={newItemData.originalPrice}
                      onChange={(e) => setNewItemData({ ...newItemData, originalPrice: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                      Category *
                    </label>
                    <select
                      value={newItemData.category}
                      onChange={(e) => setNewItemData({ ...newItemData, category: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                    >
                      {["Pizza", "Burger", "Biryani", "Drinks", "Dessert", "Chinese", "Fast Food", "Indian", "Snacks"].map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                      Food Type *
                    </label>
                    <select
                      value={newItemData.type}
                      onChange={(e) => setNewItemData({ ...newItemData, type: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                    >
                      <option value="Veg">Pure Veg</option>
                      <option value="Non-Veg">Non-Veg</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                    Dish Image URL *
                  </label>
                  <input
                    type="url"
                    required
                    placeholder="https://images.unsplash.com/photo-..."
                    value={newItemData.image}
                    onChange={(e) => setNewItemData({ ...newItemData, image: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                      GST (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      placeholder="e.g. 5"
                      value={newItemData.gst}
                      onChange={(e) => setNewItemData({ ...newItemData, gst: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                      Packaging Charges
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setNewItemData((prev) => ({
                          ...prev,
                          hasPackingFee: !prev.hasPackingFee,
                          packingFee: !prev.hasPackingFee ? prev.packingFee : "",
                        }))
                      }
                      className={`w-full h-[42px] px-3.5 rounded-xl border transition-all flex items-center justify-between cursor-pointer ${newItemData.hasPackingFee
                        ? "bg-rose-50 dark:bg-rose-950/40 border-[#E23744] text-[#E23744]"
                        : "bg-white dark:bg-zinc-800 border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-zinc-300"
                        }`}
                    >
                      <span className="font-semibold text-xs">
                        {newItemData.hasPackingFee ? "Enabled" : "Add Packing Fee"}
                      </span>
                      <div
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${newItemData.hasPackingFee ? "bg-[#E23744]" : "bg-gray-200 dark:bg-zinc-700"
                          }`}
                      >
                        <div
                          className={`w-4 h-4 bg-white rounded-full shadow-xs transform transition-transform ${newItemData.hasPackingFee ? "translate-x-4" : "translate-x-0"
                            }`}
                        />
                      </div>
                    </button>
                  </div>
                </div>

                {newItemData.hasPackingFee && (
                  <div>
                    <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                      Packaging Charge Amount (₹ per unit) *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      step="1"
                      placeholder="e.g. 15"
                      value={newItemData.packingFee}
                      onChange={(e) =>
                        setNewItemData({ ...newItemData, packingFee: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                    />
                  </div>
                )}

                <div>
                  <label className="block font-bold text-gray-700 dark:text-zinc-300 mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Fresh ingredients, cooked with authentic spices..."
                    value={newItemData.description}
                    onChange={(e) => setNewItemData({ ...newItemData, description: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-800 dark:text-zinc-100 focus:outline-none focus:border-[#E23744]"
                  ></textarea>
                </div>

                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowAddItemModal(false)}
                    className="px-4 py-2.5 rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 font-bold text-xs cursor-pointer hover:bg-gray-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#E23744] text-white font-bold text-xs shadow hover:bg-rose-700 transition cursor-pointer"
                  >
                    Save Dish
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default VingoOwner;
