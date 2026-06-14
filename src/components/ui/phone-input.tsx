import * as React from "react"
import {
  buildCountryData,
  defaultCountries,
  parseCountry,
  PhoneInput as InternationalPhoneInput,
} from "react-international-phone"
import type {
  CountryData,
  PhoneInputProps as InternationalPhoneInputProps,
} from "react-international-phone"
import "react-international-phone/style.css"

import { cn } from "@/lib/utils"

type PhoneInputProps = Omit<InternationalPhoneInputProps, "value" | "onChange"> & {
  value?: string
  onChange?: (value: string) => void
}

const eastAfricaMasks: Partial<Record<string, string>> = {
  ke: "... ... ...",
  rw: "... ... ...",
  tz: "... ... ...",
  ug: "... ... ...",
}

const phoneCountries = defaultCountries.map<CountryData>((country) => {
  const parsedCountry = parseCountry(country)
  const mask = eastAfricaMasks[parsedCountry.iso2]

  if (!mask) return country

  return buildCountryData({
    ...parsedCountry,
    format: mask,
  })
})

const phoneInputVars = {
  "--react-international-phone-height": "36px",
  "--react-international-phone-border-radius": "0.75rem",
  "--react-international-phone-border-color": "hsl(var(--input))",
  "--react-international-phone-background-color": "hsl(var(--background))",
  "--react-international-phone-text-color": "hsl(var(--foreground))",
  "--react-international-phone-dropdown-shadow": "var(--shadow-lg)",
  "--react-international-phone-dropdown-item-background-color": "hsl(var(--popover))",
  "--react-international-phone-dropdown-item-text-color": "hsl(var(--popover-foreground))",
  "--react-international-phone-selected-dropdown-item-background-color": "hsl(var(--secondary))",
  "--react-international-phone-selected-dropdown-item-text-color": "hsl(var(--secondary-foreground))",
  "--react-international-phone-dropdown-item-dial-code-color": "hsl(var(--muted-foreground))",
  "--react-international-phone-country-selector-background-color-hover": "hsl(var(--muted))",
  "--react-international-phone-font-size": "0.875rem",
} as React.CSSProperties

function PhoneInput({
  value = "",
  onChange,
  className,
  style,
  inputClassName,
  countrySelectorStyleProps,
  dialCodePreviewStyleProps,
  defaultCountry = "rw",
  preferredCountries = ["rw", "ke", "ug", "tz"],
  inputProps,
  ...props
}: PhoneInputProps) {
  return (
    <InternationalPhoneInput
      countries={phoneCountries}
      defaultCountry={defaultCountry}
      preferredCountries={preferredCountries}
      defaultMask="... ... ..."
      disableDialCodeAndPrefix
      showDisabledDialCodeAndPrefix
      value={value}
      onChange={(phone) => onChange?.(phone)}
      className={cn(
        "w-full rounded-xl transition focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20",
        className
      )}
      inputClassName={cn(
        "h-9 min-w-0 rounded-r-xl border-l-0 bg-background px-3 text-sm",
        "placeholder:text-muted-foreground focus-visible:outline-none",
        inputClassName
      )}
      countrySelectorStyleProps={{
        ...countrySelectorStyleProps,
        buttonClassName: cn(
          "h-9 min-w-12 rounded-l-xl border-r-0 bg-background px-2.5 transition-colors hover:bg-muted/80 focus-visible:outline-none",
          countrySelectorStyleProps?.buttonClassName
        ),
        buttonContentWrapperClassName: cn(
          "gap-1.5",
          countrySelectorStyleProps?.buttonContentWrapperClassName
        ),
        flagStyle: {
          width: 20,
          height: 20,
          ...countrySelectorStyleProps?.flagStyle,
        },
        dropdownArrowClassName: cn(
          "text-muted-foreground",
          countrySelectorStyleProps?.dropdownArrowClassName
        ),
        dropdownStyleProps: {
          className:
            "z-50 mt-1 max-h-64 rounded-xl border border-border bg-popover text-popover-foreground shadow-lg",
          listItemClassName: "transition-colors hover:bg-muted/80",
          listItemSelectedClassName: "bg-secondary text-secondary-foreground",
          listItemFocusedClassName: "bg-secondary text-secondary-foreground",
          listItemCountryNameClassName: "text-sm",
          listItemDialCodeClassName: "text-xs text-muted-foreground",
          preferredListDividerClassName: "bg-border",
          ...countrySelectorStyleProps?.dropdownStyleProps,
        },
      }}
      dialCodePreviewStyleProps={{
        ...dialCodePreviewStyleProps,
        className: cn(
          "h-9 border-x-0 bg-muted/35 px-2.5 text-sm font-medium text-muted-foreground",
          dialCodePreviewStyleProps?.className
        ),
      }}
      inputProps={{
        autoComplete: "tel",
        inputMode: "numeric",
        ...inputProps,
      }}
      style={{
        ...phoneInputVars,
        ...style,
      }}
      {...props}
    />
  )
}

export { PhoneInput }
