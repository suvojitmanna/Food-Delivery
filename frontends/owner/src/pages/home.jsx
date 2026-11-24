import OwnerDashboard from "../components/OwnerDashboard";

const Home = () => {
  return (
    <div className="w-full min-h-screen flex flex-col items-center bg-[#F8FAFC] dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 transition-colors duration-200">
      <OwnerDashboard />
    </div>
  );
};

export default Home;
