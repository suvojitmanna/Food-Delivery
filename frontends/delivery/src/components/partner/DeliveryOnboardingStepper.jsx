import { FiCheck } from "react-icons/fi";
import { DELIVERY_STEPS } from "./deliveryOnboardingConstants";

const DeliveryOnboardingStepper = ({
  currentStep,
  completedSteps = [],
  onStepClick,
}) => {
  return (
    <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-gray-100 dark:border-zinc-800 p-4 sm:p-5 shadow-sm">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {DELIVERY_STEPS.map((item) => {
          const Icon = item.icon;
          const isCurrent = currentStep === item.step;
          const isDone =
            completedSteps.includes(item.step) || item.step < currentStep;
          const isClickable = item.step <= currentStep || isDone;

          return (
            <button
              key={item.step}
              type="button"
              disabled={!isClickable}
              onClick={() => isClickable && onStepClick?.(item.step)}
              className={`text-left p-3 rounded-xl border transition-all flex items-start gap-3 ${
                isCurrent
                  ? "bg-rose-50/70 dark:bg-rose-950/30 border-[#E23744] shadow-xs"
                  : isDone
                    ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/40 hover:border-emerald-300 cursor-pointer"
                    : "bg-gray-50/70 dark:bg-zinc-800/40 border-gray-100 dark:border-zinc-800 opacity-75 cursor-not-allowed"
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-xs font-extrabold ${
                  isCurrent
                    ? "bg-[#E23744] text-white"
                    : isDone
                      ? "bg-emerald-600 text-white"
                      : "bg-gray-200 dark:bg-zinc-700 text-gray-500 dark:text-zinc-400"
                }`}
              >
                {isDone && !isCurrent ? <FiCheck size={15} /> : <Icon size={15} />}
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                  Step {item.step} of {DELIVERY_STEPS.length}
                </p>
                <p
                  className={`text-xs font-extrabold truncate mt-0.5 ${
                    isCurrent
                      ? "text-[#E23744] dark:text-rose-400"
                      : "text-gray-900 dark:text-white"
                  }`}
                >
                  {item.title}
                </p>
                <p className="text-[10px] text-gray-500 dark:text-zinc-400 truncate mt-0.5">
                  {item.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default DeliveryOnboardingStepper;
