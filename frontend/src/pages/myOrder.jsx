import { useNavigate } from "react-router-dom";
import UserOrderPage from "../components/userOrderPage";
import OwnerOrderPage from "../components/ownerOrderPage";
import { IoIosArrowRoundBack } from "react-icons/io";
import { useDispatch, useSelector } from "react-redux";
import { useEffect } from "react";
import { setMyOrders, updateRealtimeOrderStatus } from "../redux/userSlice";
import socket from "../socket";

const MyOrder = () => {
  const navigate = useNavigate();

  const { userData, myOrders, shopInMyCity } = useSelector(
    (state) => state.user,
  );

  const dispatch = useDispatch();

  useEffect(() => {
    if (!userData?._id || !socket) return;

    const handleNewOrder = (data) => {
      const ownerId = data.shopOrders?.[0]?.owner?._id;
      if (ownerId?.toString() === userData._id.toString()) {
        dispatch(setMyOrders([data, ...myOrders]));
      }
    };

    const handleUpdateStatus = ({ orderId, shopId, status, userId }) => {
      if (userId?.toString() === userData._id.toString()) {
        dispatch(updateRealtimeOrderStatus({ orderId, shopId, status }));
      }
    };

    socket.on("update-status", handleUpdateStatus);
    socket.on("newOrder", handleNewOrder);

    return () => {
      socket.off("newOrder", handleNewOrder);
      socket.off("update-status", handleUpdateStatus);
    };
  }, [userData?._id, myOrders, dispatch, socket]);

  return (
    <div className="min-h-screen bg-[#fff9f6]">
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="flex items-center gap-4 mb-8">
          <button
            onClick={() => navigate("/")}
            className="w-10 h-10 rounded-full bg-white shadow flex items-center justify-center hover:bg-orange-50 transition cursor-pointer"
          >
            <IoIosArrowRoundBack size={30} className="text-[#ff4d2d]" />
          </button>

          <h1 className="text-3xl font-bold text-gray-800">My Orders</h1>
        </div>

        {/* Content */}
        {userData?.role === "user" ? (
          <UserOrderPage orders={myOrders} shop={shopInMyCity} />
        ) : userData?.role === "owner" ? (
          <OwnerOrderPage orders={myOrders} />
        ) : (
          <div className="bg-white rounded-2xl shadow p-10 text-center text-gray-500">
            Unauthorized or invalid user role.
          </div>
        )}
      </div>
    </div>
  );
};

export default MyOrder;
