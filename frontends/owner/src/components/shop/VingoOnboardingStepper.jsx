import { FiCheck, FiFileText, FiShield } from "react-icons/fi";
import { VINGO_STEPS } from "./vingoOnboardingConstants";

const VingoOnboardingStepper = ({
  currentStep,
  completedSteps,
  onStepSelect,
  isNewMode,
}) => {
  const progressPercent = isNewMode
    ? Math.round((completedSteps.length / VINGO_STEPS.length) * 100)
    : 100;

  return (
    <aside className="space-y-4">
      <div className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-3xl p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-zinc-800">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[#E23744] italic font-black text-xl tracking-tight">
                Vingo
              </span>
              <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/50 border border-rose-200/70 dark:border-rose-900/50 text-[10px] font-black uppercase tracking-wider text-[#E23744]">
                Partner
              </span>
            </div>
            <p className="text-xs font-bold text-slate-600 dark:text-zinc-300 mt-1">
              {isNewMode ? "Create your restaurant page" : "Manage outlet profile"}
            </p>
          </div>
          <span className="text-xs font-black text-[#E23744] bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1 rounded-full tabular-nums">
            {progressPercent}%
          </span>
        </div>

        <div className="w-full h-1.5 bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden mt-3 mb-4">
          <div
            className="h-full bg-gradient-to-r from-[#E23744] to-[#ff4d2d] transition-all duration-300 rounded-full"
            style={{ width: `${Math.max(progressPercent, 12)}%` }}
          />
        </div>

        <div className="space-y-2">
          {VINGO_STEPS.map((step) => {
            const isActive = currentStep === step.id;
            const isDone = completedSteps.includes(step.id);
            const canClick =
              !isNewMode || isDone || step.id <= Math.max(...completedSteps, 1) + 1;

            return (
              <button
                key={step.id}
                type="button"
                disabled={!canClick}
                onClick={() => canClick && onStepSelect(step.id)}
                className={`w-full text-left p-3 rounded-2xl border transition-all flex items-start gap-3 ${
                  isActive
                    ? "border-[#E23744] bg-rose-50/70 dark:bg-rose-950/25 shadow-2xs"
                    : isDone
                      ? "border-emerald-200/80 dark:border-emerald-900/40 bg-emerald-50/40 dark:bg-emerald-950/15 hover:border-emerald-300 cursor-pointer"
                      : canClick
                        ? "border-slate-200/80 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 cursor-pointer"
                        : "border-slate-100 dark:border-zinc-800/60 opacity-60 cursor-not-allowed"
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-xl text-xs font-black flex items-center justify-center shrink-0 mt-0.5 ${
                    isActive
                      ? "bg-[#E23744] text-white shadow-sm shadow-rose-500/25"
                      : isDone
                        ? "bg-emerald-500 text-white"
                        : "bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400"
                  }`}
                >
                  {isDone && !isActive ? <FiCheck size={14} /> : step.id}
                </span>

                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs font-extrabold leading-snug ${
                      isActive
                        ? "text-[#E23744]"
                        : "text-slate-800 dark:text-zinc-100"
                    }`}
                  >
                    {step.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 leading-snug">
                    {step.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="hidden lg:block bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-3xl p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-zinc-100">
          <FiFileText className="text-[#E23744]" />
          <span>Documents Required</span>
        </div>
        <ul className="space-y-2 text-[11px] text-slate-600 dark:text-zinc-400 font-medium">
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E23744]" />
            <span>FSSAI License (14 digits)</span>
          </li>
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E23744]" />
            <span>PAN Card (Individual / Business)</span>
          </li>
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E23744]" />
            <span>Bank Account & IFSC for payouts</span>
          </li>
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E23744]" />
            <span>GST Certificate (if applicable)</span>
          </li>
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E23744]" />
            <span>Menu & high-res food photo</span>
          </li>
        </ul>
        <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex items-center gap-1.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
          <FiShield size={12} />
          <span>Verified onboarding goes live within 24–48 hrs</span>
        </div>
      </div>
    </aside>
  );
};

export default VingoOnboardingStepper;
