const AssignmentSkeleton = () => {
  return (
    <div className="flex flex-col gap-4 w-full mt-2">
      {[1, 2, 3].map((skeleton) => (
        <div
          key={skeleton}
          className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm overflow-hidden flex flex-col border border-gray-200 dark:border-zinc-800 animate-pulse"
        >
          <div className="bg-gray-800 dark:bg-zinc-950 p-4 flex justify-between items-center">
            <div>
              <div className="h-2 w-16 bg-gray-600 rounded mb-2"></div>
              <div className="h-6 w-24 bg-gray-500 rounded"></div>
            </div>
            <div className="flex flex-col items-end">
              <div className="h-2 w-20 bg-gray-600 rounded mb-2"></div>
              <div className="h-8 w-20 bg-gray-700 rounded-lg"></div>
            </div>
          </div>

          <div className="p-5 flex flex-col gap-5">
            <div className="flex items-start gap-3">
              <div className="mt-1 h-10 w-10 bg-gray-200 dark:bg-zinc-800 rounded-full shrink-0"></div>
              <div className="w-full">
                <div className="h-2 w-10 bg-gray-200 dark:bg-zinc-800 rounded mb-2"></div>
                <div className="h-4 w-1/2 bg-gray-300 dark:bg-zinc-700 rounded mb-3"></div>
                <div className="h-3 w-full bg-gray-100 dark:bg-zinc-800 rounded mb-1"></div>
                <div className="h-3 w-3/4 bg-gray-100 dark:bg-zinc-800 rounded mb-2"></div>
                <div className="h-2 w-1/3 bg-gray-200 dark:bg-zinc-800 rounded"></div>
              </div>
            </div>

            <div className="h-px w-full bg-gray-100 dark:bg-zinc-800"></div>
            <div className="flex items-start gap-3">
              <div className="mt-1 h-10 w-10 bg-gray-200 dark:bg-zinc-800 rounded-full shrink-0"></div>
              <div className="w-full">
                <div className="h-2 w-10 bg-gray-200 dark:bg-zinc-800 rounded mb-2"></div>
                <div className="h-4 w-1/2 bg-gray-300 dark:bg-zinc-700 rounded mb-3"></div>
                <div className="h-3 w-full bg-gray-100 dark:bg-zinc-800 rounded mb-1"></div>
                <div className="h-3 w-3/4 bg-gray-100 dark:bg-zinc-800 rounded mb-2"></div>
                <div className="h-2 w-1/3 bg-gray-200 dark:bg-zinc-800 rounded"></div>
              </div>
            </div>
          </div>
          <div className="bg-gray-50 dark:bg-zinc-950 px-4 py-3 border-t border-b border-gray-100 dark:border-zinc-800">
            <div className="h-3 w-1/2 bg-gray-200 dark:bg-zinc-800 rounded"></div>
          </div>
          <div className="p-4 bg-white dark:bg-zinc-900">
            <div className="w-full h-14 bg-gray-200 dark:bg-zinc-800 rounded-xl"></div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default AssignmentSkeleton;
