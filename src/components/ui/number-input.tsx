import * as React from "react";

import { cn } from "@/lib/utils";

type NumberInputProps = Omit<
  React.ComponentProps<"input">,
  "defaultValue" | "inputMode" | "onChange" | "type" | "value"
> & {
  value: number | string | null | undefined;
  onValueChange: (value: string) => void;
  allowDecimal?: boolean;
  allowNegative?: boolean;
};

function normalizeNumericValue(
  value: string,
  { allowDecimal, allowNegative }: Pick<NumberInputProps, "allowDecimal" | "allowNegative">,
) {
  const sanitized = value.replace(/,/g, "");
  const hasNegative = allowNegative && sanitized.startsWith("-");
  const body = hasNegative ? sanitized.slice(1) : sanitized;

  let normalized = "";
  let seenDecimal = false;

  for (const char of body) {
    if (/\d/.test(char)) {
      normalized += char;
      continue;
    }

    if (allowDecimal && char === "." && !seenDecimal) {
      normalized += char;
      seenDecimal = true;
    }
  }

  if (hasNegative) {
    return normalized ? `-${normalized}` : "-";
  }

  return normalized;
}

function formatNumericValue(value: string, allowDecimal?: boolean) {
  if (!value) return "";
  if (value === "-") return value;

  const isNegative = value.startsWith("-");
  const unsigned = isNegative ? value.slice(1) : value;
  const hasDecimal = allowDecimal && unsigned.includes(".");
  const [integerPart = "", decimalPart = ""] = unsigned.split(".");
  const normalizedInteger = integerPart ? String(Number.parseInt(integerPart, 10)) : "0";
  const formattedInteger = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(Number(normalizedInteger));

  return `${isNegative ? "-" : ""}${formattedInteger}${hasDecimal ? "." : ""}${decimalPart}`;
}

function findCursorPosition(displayValue: string, meaningfulLength: number) {
  if (meaningfulLength <= 0) return 0;

  let seen = 0;

  for (let index = 0; index < displayValue.length; index += 1) {
    const char = displayValue[index];
    if (/\d|[.-]/.test(char)) {
      seen += 1;
    }

    if (seen >= meaningfulLength) {
      return index + 1;
    }
  }

  return displayValue.length;
}

export const NumberInput = React.forwardRef<HTMLInputElement, NumberInputProps>(
  (
    {
      allowDecimal = false,
      allowNegative = false,
      className,
      onValueChange,
      value,
      ...props
    },
    ref,
  ) => {
    const inputRef = React.useRef<HTMLInputElement | null>(null);
    const pendingCursorRef = React.useRef<number | null>(null);

    const rawValue = React.useMemo(() => {
      if (value === null || value === undefined) return "";
      return typeof value === "number" ? String(value) : value;
    }, [value]);

    const displayValue = React.useMemo(
      () => formatNumericValue(rawValue, allowDecimal),
      [allowDecimal, rawValue],
    );

    React.useImperativeHandle(ref, () => inputRef.current as HTMLInputElement, []);

    React.useLayoutEffect(() => {
      if (pendingCursorRef.current === null || !inputRef.current) return;

      const nextPosition = findCursorPosition(displayValue, pendingCursorRef.current);
      inputRef.current.setSelectionRange(nextPosition, nextPosition);
      pendingCursorRef.current = null;
    }, [displayValue]);

    return (
      <input
        {...props}
        ref={inputRef}
        type="text"
        inputMode={allowDecimal ? "decimal" : "numeric"}
        value={displayValue}
        onChange={(event) => {
          const cursor = event.target.selectionStart ?? event.target.value.length;
          const meaningfulLength = normalizeNumericValue(event.target.value.slice(0, cursor), {
            allowDecimal,
            allowNegative,
          }).length;

          pendingCursorRef.current = meaningfulLength;
          onValueChange(
            normalizeNumericValue(event.target.value, {
              allowDecimal,
              allowNegative,
            }),
          );
        }}
        className={cn(
          "flex px-3 py-2 w-full h-10 text-base rounded-md border border-input bg-background ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className,
        )}
      />
    );
  },
);

NumberInput.displayName = "NumberInput";
