import {
  type BrandVariants,
  type Theme,
  createDarkTheme,
  createLightTheme,
} from "@fluentui/react-components"

export const cafeteriaBrand: BrandVariants = {
  10: "#0B0920",
  20: "#16123A",
  30: "#221C54",
  40: "#2D256E",
  50: "#392F88",
  60: "#4438A2",
  70: "#5042BC",
  80: "#5B4BD6",
  90: "#6E60DB",
  100: "#8276E0",
  110: "#968BE5",
  120: "#A9A0EA",
  130: "#BCB5F0",
  140: "#D0CAF5",
  150: "#E4E0FA",
  160: "#F7F5FF",
}

export const cafeteriaLightTheme: Theme = createLightTheme(cafeteriaBrand)
export const cafeteriaDarkTheme: Theme = {
  ...createDarkTheme(cafeteriaBrand),
  colorBrandForeground1: cafeteriaBrand[110],
}
