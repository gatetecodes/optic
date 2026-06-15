import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { formatNumberAmount } from "#/shared/lib/formatting";

type CurrencyAmountProps = {
  amount: number | null | undefined;
  currency?: string;
  className?: string;
  amountClassName?: string;
  currencyClassName?: string;
  prefix?: string;
  suffix?: ReactNode;
};

export function CurrencyAmount({
  amount,
  currency = "RWF",
  className,
  amountClassName,
  currencyClassName,
  prefix = "",
  suffix,
}: CurrencyAmountProps) {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return <span className={cn(className, amountClassName)}>—</span>;
  }

  return (
    <span className={cn("inline-flex items-baseline gap-1 whitespace-nowrap", className)}>
      <span className={amountClassName}>
        {prefix}
        {formatNumberAmount(amount)}
      </span>
      <span
        className={cn(
          "text-[0.72em] font-semibold uppercase tracking-[0.08em] opacity-70",
          currencyClassName,
        )}
      >
        {currency}
      </span>
      {suffix}
    </span>
  );
}
