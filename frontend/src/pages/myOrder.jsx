import { useNavigate } from "react-router-dom";
import UserOrderPage from "../components/userOrderPage";
import OwnerOrderPage from "../components/ownerOrderPage";
import { IoIosArrowRoundBack } from "react-icons/io";
import { useDispatch, useSelector } from "react-redux";
import { useEffect } from "react";
import { addMyOrder, updateRealtimeOrderStatus } from "../redux/userSlice";
import socket from "../socket";

const MyOrder = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { userData, myOrders, shopInMyCity } = useSelector(
    (state) => state.user,
  );
  useEffect(() => {
    if (!socket || !userData?._id) return;

    const handleUpdateStatus = ({ orderId, shopId, status, userId }) => {
      if (userId?.toString() !== userData._id.toString()) {
        return;
      }
      dispatch(updateRealtimeOrderStatus({ orderId, shopId, status }));
    };
    const handleOrderCancelled = ({ orderId, shopId, status }) => {
      dispatch(updateRealtimeOrderStatus({ orderId, shopId, status }));
    };
    const handleNewOrder = (data) => {
      const ownerId = data.shopOrders?.[0]?.owner?._id;
      if (ownerId?.toString() === userData._id.toString()) {
        dispatch(addMyOrder(data));
      }
    };
    socket.on("update-status", handleUpdateStatus);
    socket.on("order-cancelled", handleOrderCancelled);
    socket.on("newOrder", handleNewOrder);
    return () => {
      socket.off("update-status", handleUpdateStatus);
      socket.off("order-cancelled", handleOrderCancelled);
      socket.off("newOrder", handleNewOrder);
    };
  }, [userData?._id, dispatch]);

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

        {userData?.role === "user" ? (
          <UserOrderPage
            orders={Array.isArray(myOrders) ? myOrders : []}
            shop={shopInMyCity}
          />
        ) : userData?.role === "owner" ? (
          <OwnerOrderPage orders={Array.isArray(myOrders) ? myOrders : []} />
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
