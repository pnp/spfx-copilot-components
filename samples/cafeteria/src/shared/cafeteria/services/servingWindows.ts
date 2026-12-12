import type { MealPeriod } from "../models"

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

export function getServingWindow(now: Date): IServingWindow | undefined {
  const current = now.getHours() * 60 + now.getMinutes()
  return CAMPUS_SERVING_WINDOWS.find(
    (window) =>
      current >= minuteOfDay(window.start) &&
      current < minuteOfDay(window.end),
  )
}

export function getNextServingWindow(now: Date): IServingWindow | undefined {
  const current = now.getHours() * 60 + now.getMinutes()
  return CAMPUS_SERVING_WINDOWS.find((window) => minuteOfDay(window.start) > current)
}
