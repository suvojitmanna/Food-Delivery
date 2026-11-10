const DeliveryStatusHeader = ({ locationName, requestsCount }) => {
  return (
    <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm p-4 flex justify-between items-center border border-gray-100 dark:border-zinc-800">
      <div className="flex items-center gap-3">
        <div className="relative flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
        </div>
        <div>
          <h1 className="text-base font-black text-gray-900 dark:text-white leading-tight">
            Online
          </h1>
          <p className="text-[10px] font-bold text-gray-400 dark:text-zinc-400 uppercase tracking-wide mt-0.5 truncate max-w-[200px]">
            {locationName}
          </p>
        </div>
      </div>
      <div className="bg-red-50 dark:bg-rose-950/40 text-[#E23744] dark:text-rose-400 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border border-transparent dark:border-rose-900/30">
        {requestsCount} Requests
      </div>
    </div>
  );
};

export default DeliveryStatusHeader;
