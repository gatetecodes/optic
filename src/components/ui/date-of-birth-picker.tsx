import * as React from "react"
import { format, subYears } from "date-fns"
import { Calendar as CalendarIcon, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

function parseDateOfBirth(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined

  const [year, month, day] = value.split("-").map(Number)
  return new Date(year, month - 1, day)
}

interface DateOfBirthPickerProps {
  value?: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
  disabled?: boolean
}

function DateOfBirthPicker({
  value,
  onChange,
  placeholder = "Select date",
  className,
  disabled = false,
}: DateOfBirthPickerProps) {
  const selectedDate = React.useMemo(() => parseDateOfBirth(value), [value])
  const [open, setOpen] = React.useState(false)
  const [month, setMonth] = React.useState<Date>(selectedDate ?? subYears(new Date(), 30))

  React.useEffect(() => {
    if (selectedDate) {
      setMonth(selectedDate)
      return
    }

    setMonth(subYears(new Date(), 30))
  }, [selectedDate])

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            className={cn(
              "h-9 flex-1 justify-start text-left text-sm font-normal",
              !selectedDate && "text-muted-foreground"
            )}
          >
            <CalendarIcon className="h-4 w-4 text-[#2d8a9e]" />
            {selectedDate ? format(selectedDate, "PPP") : <span>{placeholder}</span>}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            month={month}
            onMonthChange={setMonth}
            selected={selectedDate}
            onSelect={(date) => {
              onChange(date ? format(date, "yyyy-MM-dd") : "")
              if (date) setOpen(false)
            }}
            captionLayout="dropdown"
            navLayout="after"
            startMonth={new Date(1920, 0)}
            endMonth={new Date()}
            disabled={{ after: new Date() }}
            autoFocus
          />
        </PopoverContent>
      </Popover>
      {selectedDate ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={disabled}
          className="h-9 w-9 shrink-0 rounded-lg text-muted-foreground hover:text-foreground"
          onClick={() => onChange("")}
          aria-label="Clear date of birth"
        >
          <X className="h-4 w-4" />
        </Button>
      ) : null}
    </div>
  )
}

export { DateOfBirthPicker }
