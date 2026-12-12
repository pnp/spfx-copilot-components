import type { Allergen, DietaryTag, MealPeriod } from "./enums"
import type { ICafeteria } from "./ICafeteria"
import type { IMenuItem } from "./IMenuItem"

export interface IListCafeteriasFilter {
  openNow?: boolean
  building?: string
}

export interface IGetMenuArgs {
  cafeteriaId: string
  /** ISO date; defaults to today in the cafeteria's own time zone when omitted. */
  date?: string
}

export interface ISearchMenuItemsFilter {
  query?: string
  dietaryTags?: DietaryTag[]
  maxPrice?: number
  cafeteriaId?: string
  date?: string
}

export interface IGetCafeteriaDetailsArgs {
  cafeteriaId: string
}

export interface IGetWeeklyMenuArgs {
  cafeteriaId: string
  weekStart?: string
  mealPeriod?: MealPeriod
}

export interface IWeeklyMenuDay {
  date: string
  published: boolean
  items: IMenuItem[]
}

export interface ISuggestLunchArgs {
  dietaryTags?: DietaryTag[]
  maxPrice?: number
  excludeDishIds?: string[]
}

export interface ILunchSuggestion {
  cafeteria: ICafeteria
  item: IMenuItem
  reasons: string[]
}

export interface IGetDishDetailsArgs {
  menuItemId?: string
  dishName?: string
  cafeteriaId?: string
  allergen?: Allergen
}

export interface IFindNearestCafeteriaArgs {
  fromBuilding?: string
  openNow?: boolean
}

export interface INearbyCafeteria {
  cafeteria: ICafeteria
  walkMinutes: number
}

export interface IGetTodaysSpecialsArgs {
  date?: string
  openNow?: boolean
}

export interface ISpecialMenuItem {
  cafeteria: ICafeteria
  item: IMenuItem
}

export interface IRateDishArgs {
  menuItemId?: string
  dishName?: string
  stars?: number
  confirmed?: boolean
}

export interface IDishRating {
  item: IMenuItem
  stars: number
  averageRating?: number
  ratingCount: number
}
