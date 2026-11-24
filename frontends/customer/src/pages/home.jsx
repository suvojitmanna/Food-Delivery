import UserDashboard from "../components/UserDashboard";

const Home = () => {
  return (
    <div className="w-full min-h-screen flex flex-col items-center bg-[#F8FAFC] dark:bg-[black] text-slate-900 dark:text-zinc-100 transition-colors duration-200">
      <UserDashboard />
    </div>
  );
};

export default Home;
