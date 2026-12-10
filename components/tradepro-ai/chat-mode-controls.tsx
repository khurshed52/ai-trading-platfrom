"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, MessageSquare, ShieldCheck, Sparkles, X } from "lucide-react";

import type { TradeProAiMode } from "@/services/tradepro-ai.service";

type ChatModeSelectorProps = {
  disabled?: boolean;
  mode: TradeProAiMode;
  onChange: (mode: TradeProAiMode) => void;
  supportAgentEnabled: boolean;
};

type ModeOption = {
  icon: typeof MessageSquare;
  label: string;
  value: TradeProAiMode;
};

const modeOptions: readonly ModeOption[] = [
  { value: "standard", label: "Standard Chat", icon: MessageSquare },
  { value: "support", label: "AI Support Agent", icon: Sparkles },
];

export const aiAgentTooltipMessages = [
  "Meet your TradePro AI Agent.",
  "Your intelligent trading support companion.",
  "Ask about your accounts, KYC and transactions.",
  "Get answers grounded in your TradePro data.",
  "Explore TradePro with AI-powered assistance.",
] as const;

export const AI_AGENT_TOOLTIP_INTERVAL_MS = 3_500;
const AI_AGENT_TOOLTIP_DISMISSED_KEY = "tradepro-ai-agent-tooltip-dismissed";
const TOOLTIP_TRANSITION_MS = 220;

type TooltipPosition = {
  bottom?: number;
  left: number;
  pointerLeft: number;
  placement: "above" | "below";
  top?: number;
  width: number;
};

function AiAgentTooltip({
  anchor,
  onDismiss,
}: {
  anchor: HTMLButtonElement;
  onDismiss: () => void;
}) {
  const [messageIndex, setMessageIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [position, setPosition] = useState<TooltipPosition>();
  const swapTimerRef = useRef<number | undefined>(undefined);

  const updatePosition = useCallback(() => {
    const rect = anchor.getBoundingClientRect();
    const viewportPadding = 12;
    const width = Math.min(320, window.innerWidth - viewportPadding * 2);
    const left = Math.min(
      Math.max(rect.right - width, viewportPadding),
      window.innerWidth - width - viewportPadding,
    );
    const pointerLeft = Math.min(
      Math.max(rect.left + rect.width / 2 - left, 24),
      width - 24,
    );
    const placement = rect.top >= 120 ? "above" : "below";

    setPosition({
      left,
      pointerLeft,
      placement,
      width,
      ...(placement === "above"
        ? { bottom: window.innerHeight - rect.top + 12 }
        : { top: rect.bottom + 12 }),
    });
  }, [anchor]);

  useEffect(() => {
    const positionFrame = window.requestAnimationFrame(updatePosition);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.cancelAnimationFrame(positionFrame);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [updatePosition]);

  useEffect(() => {
    if (isPaused) return;

    const rotationTimer = window.setTimeout(() => {
      setIsTransitioning(true);
      swapTimerRef.current = window.setTimeout(() => {
        setMessageIndex((current) =>
          (current + 1) % aiAgentTooltipMessages.length,
        );
        setIsTransitioning(false);
      }, TOOLTIP_TRANSITION_MS);
    }, AI_AGENT_TOOLTIP_INTERVAL_MS);

    return () => window.clearTimeout(rotationTimer);
  }, [isPaused, messageIndex]);

  useEffect(
    () => () => {
      if (swapTimerRef.current !== undefined) {
        window.clearTimeout(swapTimerRef.current);
      }
    },
    [],
  );

  if (!position) return null;

  return createPortal(
    <aside
      role="note"
      aria-label="About TradePro AI Agent"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsPaused(false);
      }}
      className={`fixed z-[100] min-h-[76px] rounded-2xl border border-blue-100 bg-white px-4 py-3 pr-10 text-sm text-slate-700 shadow-[0_16px_45px_rgba(15,23,42,0.18)] transition duration-200 ease-out motion-reduce:transform-none motion-reduce:transition-none ${
        isTransitioning
          ? "-translate-y-1 opacity-0"
          : "translate-y-0 opacity-100"
      }`}
      style={{
        width: position.width,
        left: position.left,
        top: position.top,
        bottom: position.bottom,
      }}
    >
      <span className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-blue-700">
        <Sparkles size={14} aria-hidden="true" />
        TradePro AI Agent
      </span>
      <p className="m-0 min-h-5 leading-5">{aiAgentTooltipMessages[messageIndex]}</p>
      <button
        type="button"
        aria-label="Dismiss AI Agent introduction"
        onClick={onDismiss}
        className="absolute right-2.5 top-2.5 inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <X size={14} aria-hidden="true" />
      </button>
      <span
        aria-hidden="true"
        className={`absolute size-3 rotate-45 border-blue-100 bg-white ${
          position.placement === "above"
            ? "-bottom-1.5 border-b border-r"
            : "-top-1.5 border-l border-t"
        }`}
        style={{ left: position.pointerLeft - 6 }}
      />
    </aside>,
    document.body,
  );
}

export function ChatModeSelector({
  disabled = false,
  mode,
  onChange,
  supportAgentEnabled,
}: ChatModeSelectorProps) {
  const [isTooltipVisible, setIsTooltipVisible] = useState(false);
  const [aiAgentButton, setAiAgentButton] = useState<HTMLButtonElement | null>(null);

  useEffect(() => {
    let isActive = true;
    queueMicrotask(() => {
      if (isActive) {
        setIsTooltipVisible(
          window.sessionStorage.getItem(AI_AGENT_TOOLTIP_DISMISSED_KEY) !==
            "true",
        );
      }
    });
    return () => {
      isActive = false;
    };
  }, []);

  function dismissTooltip() {
    setIsTooltipVisible(false);
    window.sessionStorage.setItem(AI_AGENT_TOOLTIP_DISMISSED_KEY, "true");
  }

  function selectMode(nextMode: TradeProAiMode) {
    if (nextMode === "support") dismissTooltip();
    onChange(nextMode);
  }

  return (
    <>
      <div
        role="group"
        aria-label="AI mode"
        className="grid w-full grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 sm:w-auto"
      >
        {modeOptions.map((option) => {
          const isSelected = option.value === mode;
          const isUnavailable =
            option.value === "support" && !supportAgentEnabled;
          const Icon = option.icon;

          return (
            <button
              key={option.value}
              ref={option.value === "support" ? setAiAgentButton : undefined}
              type="button"
              aria-pressed={isSelected}
              disabled={disabled || isUnavailable}
              title={
                isUnavailable
                  ? "The AI Support Agent is not enabled for this environment."
                  : undefined
              }
              onClick={() => selectMode(option.value)}
              className={`inline-flex min-h-10 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-lg border px-2.5 text-xs font-semibold transition sm:min-w-36 sm:px-3 ${
                isSelected
                  ? "border-blue-500 bg-blue-50 text-blue-700 shadow-sm"
                  : "border-transparent bg-transparent text-slate-600 hover:border-slate-200 hover:bg-white hover:text-slate-900"
              } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-60`}
            >
              <Icon size={15} className="shrink-0" aria-hidden="true" />
              <span className="truncate">{option.label}</span>
              {isSelected ? (
                <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white">
                  <Check size={11} strokeWidth={3} aria-hidden="true" />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      {supportAgentEnabled && isTooltipVisible && aiAgentButton ? (
        <AiAgentTooltip anchor={aiAgentButton} onDismiss={dismissTooltip} />
      ) : null}
    </>
  );
}

export function ChatModeInformation({
  mode,
  supportAgentEnabled,
}: {
  mode: TradeProAiMode;
  supportAgentEnabled: boolean;
}) {
  const isSupport = mode === "support";

  return (
    <aside
      aria-label={`${isSupport ? "AI Support Agent" : "Standard Chat"} information`}
      className={`mx-3 mt-3 flex items-start gap-3 rounded-xl px-3 py-2.5 text-xs leading-5 sm:mx-4 sm:px-4 ${
        isSupport
          ? "bg-blue-50 text-blue-950"
          : "border border-slate-200 bg-slate-50 text-slate-700"
      }`}
    >
      <span
        className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${
          isSupport ? "bg-white/80 text-blue-600" : "bg-white text-slate-600"
        }`}
      >
        {isSupport ? (
          <ShieldCheck size={17} aria-hidden="true" />
        ) : (
          <MessageSquare size={17} aria-hidden="true" />
        )}
      </span>
      <div className="min-w-0">
        <p className="m-0">
          <strong className="font-semibold">
            {isSupport ? "AI Support Agent" : "Standard Chat"}
          </strong>
          {isSupport
            ? " — Ask about your accounts, KYC, transactions and TradePro policies."
            : " — Ask general trading questions and learn about financial markets."}
        </p>
        <p className="m-0 text-slate-600">
          {isSupport
            ? "It can securely retrieve authorised account information but cannot execute financial transactions."
            : "Standard Chat provides educational guidance and does not retrieve personal account records."}
        </p>
        {!supportAgentEnabled ? (
          <p className="m-0 font-medium text-amber-700">
            AI Support Agent access is not enabled for this environment.
          </p>
        ) : null}
      </div>
    </aside>
  );
}
