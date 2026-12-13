import type { ICafeteria, MealPeriod } from "../models"
import { getOpenStatus, minutesInZone } from "./openStatus"

export const CAMPUS_TIME_ZONE = "Asia/Kolkata"

export interface IServingWindow {
  mealPeriod: MealPeriod
  start: string
  end: string
}

export const CAMPUS_SERVING_WINDOWS: IServingWindow[] = [
  { mealPeriod: "Breakfast", start: "07:00", end: "11:00" },
  { mealPeriod: "Lunch", start: "11:30", end: "15:00" },
  { mealPeriod: "Snacks", start: "16:00", end: "18:00" },
  { mealPeriod: "Dinner", start: "18:30", end: "21:00" },
]

export function minuteOfDay(time: string): number {
  const [hours, minutes] = time.split(":").map(Number)
  return hours * 60 + minutes
}

export function getServingWindow(now: Date, timeZone = CAMPUS_TIME_ZONE): IServingWindow | undefined {
  const current = minutesInZone(now, timeZone)
  return CAMPUS_SERVING_WINDOWS.find(
    (window) =>
      current >= minuteOfDay(window.start) &&
      current < minuteOfDay(window.end),
  )
}

export function getNextServingWindow(now: Date, timeZone = CAMPUS_TIME_ZONE): IServingWindow | undefined {
  const current = minutesInZone(now, timeZone)
  return CAMPUS_SERVING_WINDOWS.find((window) => minuteOfDay(window.start) > current)
}

export function getMealServiceStatus(
  cafeteria: ICafeteria,
  mealPeriod: MealPeriod,
  now: Date = new Date(),
): "current" | "upcoming" | "finished" | "closed" {
  const status = getOpenStatus(cafeteria, now)
  const window = CAMPUS_SERVING_WINDOWS.find((entry) => entry.mealPeriod === mealPeriod)
  if (!cafeteria.isActive || status.closureNotice || !status.todayHours || !window) return "closed"

  const start = Math.max(minuteOfDay(window.start), minuteOfDay(status.todayHours[0]))
  const end = Math.min(minuteOfDay(window.end), minuteOfDay(status.todayHours[1]))
  if (start >= end) return "closed"
  const current = minutesInZone(now, cafeteria.timeZone)
  if (current >= end) return "finished"
  return current < start ? "upcoming" : "current"
}
