import { useSelector } from "react-redux";
import UserDashboard from "../components/UserDashboard";
import OwnerDashboard from "../components/OwnerDashboard";
import DeliveryBoyDashboard from "../components/DeliveryBoyDashboard";
import VingoOwner from "./VingoOwner";

const Home = () => {
  const { userData } = useSelector((state) => state.user);

  return (
    <div className="w-full min-h-screen pt-20 flex flex-col items-center bg-[#FAF9F6] dark:bg-[#0c0c0e] text-slate-800 dark:text-zinc-100 transition-colors duration-200">
      {userData?.role === "user" && <UserDashboard />}
      {userData?.role === "owner" && <OwnerDashboard />}
      {userData?.role === "deliveryBoy" && <DeliveryBoyDashboard />}
      {userData?.role === "admin" && <VingoOwner />}
    </div>
  );
};

export default Home;
