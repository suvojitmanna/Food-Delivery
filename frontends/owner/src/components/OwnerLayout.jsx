import { useState, useCallback } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import OwnerSidebar from "./OwnerSidebar";
import Nav from "./Nav";
import OwnerCouponModal from "./OwnerCouponModal";
import { glassToast } from "../config";

const SIDEBAR_STORAGE_KEY = "ownerSidebarCollapsed";

const OwnerLayout = ({ children }) => {
  const { myShopData } = useSelector((state) => state.owner);
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showCouponModal, setShowCouponModal] = useState(false);

  const handleToggleCollapse = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }, []);

  const handleOpenCouponModal = useCallback(() => {
    if (!myShopData) {
      glassToast("Register your restaurant outlet first to manage coupons", "error");
      navigate("/create-edit-shop?mode=new");
      return;
    }
    setShowCouponModal(true);
  }, [myShopData, navigate]);

  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 transition-colors duration-200 flex">
      <OwnerSidebar
        collapsed={collapsed}
        onToggleCollapse={handleToggleCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onOpenAccountModal={() => setShowAccountModal(true)}
        onOpenCouponModal={handleOpenCouponModal}
      />

      <div
        className={`flex-1 min-w-0 flex flex-col min-h-screen transition-[padding-left] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          collapsed ? "lg:pl-[78px]" : "lg:pl-[264px]"
        }`}
      >
        <Nav
          insideOwnerLayout
          onOpenMobileSidebar={() => setMobileOpen(true)}
          accountModalOpen={showAccountModal}
          onAccountModalChange={setShowAccountModal}
        />

        <main className="flex-1 w-full min-w-0">{children}</main>
      </div>

      {showCouponModal && myShopData && (
        <OwnerCouponModal
          isOpen={showCouponModal}
          onClose={() => setShowCouponModal(false)}
          shopData={myShopData}
        />
      )}
    </div>
  );
};

export default OwnerLayout;
