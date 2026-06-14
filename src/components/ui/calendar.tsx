import { ChevronLeft, ChevronRight } from "lucide-react"
import { DayPicker, getDefaultClassNames } from "react-day-picker"
import type { DayPickerProps } from "react-day-picker"

import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  components,
  ...props
}: DayPickerProps) {
  const defaultClassNames = getDefaultClassNames()

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("p-3", className)}
      classNames={{
        root: cn("w-fit", defaultClassNames.root),
        months: "flex flex-col gap-4 sm:flex-row",
        month: "space-y-4",
        month_caption: "relative flex items-center justify-center px-10 pt-1",
        caption_label: "flex items-center gap-2 whitespace-nowrap text-sm font-semibold text-foreground",
        dropdowns: "flex items-center gap-2",
        dropdown_root:
          "relative flex h-9 min-w-[5.5rem] items-center rounded-xl border border-input bg-background px-3 pr-9 text-sm font-semibold text-foreground shadow-xs transition focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20",
        dropdown:
          "absolute inset-0 z-10 cursor-pointer opacity-0",
        months_dropdown:
          "h-full w-full appearance-none rounded-xl bg-transparent text-sm font-semibold text-foreground outline-none",
        years_dropdown:
          "h-full w-full appearance-none rounded-xl bg-transparent text-sm font-semibold text-foreground outline-none",
        nav: "absolute inset-x-0 top-1 flex items-center justify-between",
        button_previous: cn(
          buttonVariants({ variant: "outline" }),
          "left-0 h-8 w-8 rounded-xl bg-background p-0 text-foreground shadow-none opacity-90 hover:bg-muted hover:text-foreground"
        ),
        button_next: cn(
          buttonVariants({ variant: "outline" }),
          "right-0 h-8 w-8 rounded-xl bg-background p-0 text-foreground shadow-none opacity-90 hover:bg-muted hover:text-foreground"
        ),
        month_grid: "w-full border-collapse",
        weekdays: "flex",
        weekday: "w-9 text-[0.8rem] font-medium text-muted-foreground",
        week: "mt-2 flex w-full",
        day: "h-9 w-9 p-0 text-center text-sm",
        day_button: cn(
          buttonVariants({ variant: "ghost" }),
          "h-9 w-9 rounded-md p-0 font-normal aria-selected:opacity-100"
        ),
        selected:
          "rounded-md bg-primary text-primary-foreground [&>button]:bg-primary [&>button]:text-primary-foreground [&>button:hover]:bg-primary/90",
        today:
          "rounded-md bg-accent/15 text-accent-foreground [&>button]:font-semibold",
        outside:
          "text-muted-foreground opacity-50 aria-selected:bg-accent/10 aria-selected:text-muted-foreground aria-selected:opacity-40",
        disabled: "text-muted-foreground opacity-40",
        hidden: "invisible",
        range_start: "range-start",
        range_middle:
          "rounded-none bg-accent/15 text-accent-foreground [&>button]:rounded-none",
        range_end: "range-end",
        ...classNames,
      }}
      components={{
        Chevron: ({ className: iconClassName, orientation, ...iconProps }) =>
          orientation === "left" ? (
            <ChevronLeft className={cn("h-4 w-4", iconClassName)} {...iconProps} />
          ) : orientation === "down" ? (
            <ChevronRight
              className={cn(
                "pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 rotate-90 text-muted-foreground",
                iconClassName
              )}
              {...iconProps}
            />
          ) : (
            <ChevronRight className={cn("h-4 w-4", iconClassName)} {...iconProps} />
          ),
        ...components,
      }}
      {...props}
    />
  )
}
Calendar.displayName = "Calendar"

export { Calendar }
