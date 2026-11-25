import { useSelector } from "react-redux";
import OwnerOrderPage from "../components/ownerOrderPage";

const MyOrdersPage = () => {
  const { myOrders } = useSelector((state) => state.user);

  return (
    <div className="w-full min-h-full bg-[#F8FAFC] dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 transition-colors duration-200">
      <OwnerOrderPage orders={myOrders} />
    </div>
  );
};

export default MyOrdersPage;
