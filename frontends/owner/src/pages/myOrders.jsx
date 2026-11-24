import { useSelector } from "react-redux";
import Nav from "../components/Nav";
import OwnerOrderPage from "../components/ownerOrderPage";

const MyOrdersPage = () => {
  const { myOrders } = useSelector((state) => state.user);

  return (
    <div className="w-full min-h-screen bg-[#F8FAFC] dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 pt-16 transition-colors duration-200">
      <Nav />
      <OwnerOrderPage orders={myOrders} />
    </div>
  );
};

export default MyOrdersPage;
