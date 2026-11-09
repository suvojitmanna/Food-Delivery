import { useNavigate } from "react-router-dom";
import UserOrderPage from "../components/userOrderPage";
import OwnerOrderPage from "../components/ownerOrderPage";
import { IoIosArrowRoundBack } from "react-icons/io";
import { useSelector } from "react-redux";

const MyOrder = () => {
  const navigate = useNavigate();
  const { userData, myOrders, shopInMyCity } = useSelector(
    (state) => state.user,
  );

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#0c0c0e] text-slate-800 dark:text-zinc-100 transition-colors duration-200 pb-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="flex items-center gap-4 mb-8">
          <button
            onClick={() => navigate("/")}
            className="w-10 h-10 rounded-full bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 shadow flex items-center justify-center hover:bg-orange-50 dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            <IoIosArrowRoundBack size={30} className="text-[#ff4d2d]" />
          </button>

          <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">My Orders</h1>
        </div>

        {userData?.role === "user" ? (
          <UserOrderPage
            orders={Array.isArray(myOrders) ? myOrders : []}
            shop={shopInMyCity}
          />
        ) : userData?.role === "owner" ? (
          <OwnerOrderPage orders={Array.isArray(myOrders) ? myOrders : []} />
        ) : (
          <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow p-10 text-center text-gray-500 dark:text-zinc-400 border border-transparent dark:border-zinc-800">
            Unauthorized or invalid user role.
          </div>
        )}
      </div>
    </div>
  );
};

export default MyOrder;
