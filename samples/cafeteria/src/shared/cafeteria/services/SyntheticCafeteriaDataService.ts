import type {
  ICafeteria,
  IDishRating,
  IFindNearestCafeteriaArgs,
  IGetCafeteriaDetailsArgs,
  IGetDishDetailsArgs,
  IGetMenuArgs,
  IGetTodaysSpecialsArgs,
  IGetWeeklyMenuArgs,
  IListCafeteriasFilter,
  ILunchSuggestion,
  IMenuItem,
  INearbyCafeteria,
  IRateDishArgs,
  ISearchMenuItemsFilter,
  ISpecialMenuItem,
  ISuggestLunchArgs,
  IWeeklyMenuDay,
} from "../models"
import { MEAL_PERIOD_ORDER } from "../models"
import type { ICafeteriaDataService } from "./ICafeteriaDataService"
import { getOpenStatus, todayIsoDateInZone } from "./openStatus"
import { SEED_CAFETERIAS, SEED_TODAYS_MENU_ITEMS } from "./seedData"

const ARTIFICIAL_DELAY_MS = 200
const ratingsByDish = new Map<string, number[]>()

function isoDateFrom(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function addDays(date: string, amount: number): string {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + amount)
  return isoDateFrom(value)
}

function mondayOfWeek(date: string): string {
  const value = new Date(`${date}T00:00:00Z`)
  const offset = (value.getUTCDay() + 6) % 7
  return addDays(date, -offset)
}

function minutesToClose(cafeteria: ICafeteria, now: Date): number | undefined {
  const status = getOpenStatus(cafeteria, now)
  if (!status.isOpen || !status.todayHours) return undefined

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: cafeteria.timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
  const parts = formatter.formatToParts(now)
  let hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0)
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0)
  if (hour === 24) hour = 0
  const [closeHour, closeMinute] = status.todayHours[1].split(":").map(Number)
  return closeHour * 60 + closeMinute - (hour * 60 + minute)
}

function delay<T>(value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ARTIFICIAL_DELAY_MS))
}

function withSessionRating(item: IMenuItem): IMenuItem {
  const ratings = ratingsByDish.get(item.id)
  if (!ratings?.length) return item

  const seedCount = item.ratingCount ?? 0
  const seedTotal = (item.averageRating ?? 0) * seedCount
  const ratingCount = seedCount + ratings.length
  const averageRating = ratingCount >= 5
    ? (seedTotal + ratings.reduce((total, rating) => total + rating, 0)) / ratingCount
    : undefined
  return { ...item, ratingCount, averageRating }
}

function sortItems(items: IMenuItem[]): IMenuItem[] {
  return items.map(withSessionRating).sort((a, b) => {
    const mealDiff = MEAL_PERIOD_ORDER.indexOf(a.mealPeriod) - MEAL_PERIOD_ORDER.indexOf(b.mealPeriod)
    return mealDiff !== 0 ? mealDiff : a.sortOrder - b.sortOrder
  })
}

function allSeedMenuItems(): IMenuItem[] {
  return SEED_CAFETERIAS.reduce<IMenuItem[]>(
    (items, cafeteria) => items.concat(SEED_TODAYS_MENU_ITEMS[cafeteria.id] ?? []),
    [],
  )
}

/** Resolves the requested date against "today" in the cafeteria's own zone; synthetic seed data only models today's menu. */
function isRequestedDateToday(cafeteria: ICafeteria, date?: string): boolean {
  const today = todayIsoDateInZone(cafeteria.timeZone)
  return !date || date === today
}

export class SyntheticCafeteriaDataService implements ICafeteriaDataService {
  public async listCafeterias(filter?: IListCafeteriasFilter): Promise<ICafeteria[]> {
    let results = SEED_CAFETERIAS.filter((c) => c.isActive)

    if (filter?.building) {
      const needle = filter.building.toLowerCase()
      results = results.filter((c) => c.building.toLowerCase().includes(needle))
    }

    if (filter?.openNow) {
      results = results.filter((c) => getOpenStatus(c).isOpen)
    }

    return delay(results)
  }

  public async getCafeteriaDetails(
    args: IGetCafeteriaDetailsArgs,
  ): Promise<ICafeteria | undefined> {
    const cafeteria = SEED_CAFETERIAS.find((c) => c.id === args.cafeteriaId)
    return delay(cafeteria)
  }

  public async getMenu(
    args: IGetMenuArgs,
  ): Promise<{ published: boolean; items: IMenuItem[] }> {
    const cafeteria = SEED_CAFETERIAS.find((c) => c.id === args.cafeteriaId)
    if (!cafeteria) {
      return delay({ published: false, items: [] })
    }

    const seeded = SEED_TODAYS_MENU_ITEMS[cafeteria.id]
    if (!seeded || !isRequestedDateToday(cafeteria, args.date)) {
      return delay({ published: false, items: [] })
    }

    return delay({ published: true, items: sortItems(seeded) })
  }

  public async searchMenuItems(
    filter: ISearchMenuItemsFilter,
  ): Promise<Array<{ cafeteria: ICafeteria; items: IMenuItem[]; menuPublished: boolean }>> {
    let cafeterias = SEED_CAFETERIAS.filter((c) => c.isActive)
    if (filter.cafeteriaId) {
      cafeterias = cafeterias.filter((c) => c.id === filter.cafeteriaId)
    }

    const query = filter.query?.trim().toLowerCase()

    const groups = cafeterias.map((cafeteria) => {
      const seeded = SEED_TODAYS_MENU_ITEMS[cafeteria.id]
      const menuPublished = Boolean(seeded) && isRequestedDateToday(cafeteria, filter.date)

      if (!menuPublished || !seeded) {
        return { cafeteria, items: [], menuPublished: false }
      }

      const items = sortItems(seeded).filter((menuItem) => {
        if (query && !menuItem.title.toLowerCase().includes(query)) return false
        if (
          filter.dietaryTags &&
          filter.dietaryTags.length > 0 &&
          !filter.dietaryTags.every((tag) => menuItem.dietaryTags.includes(tag))
        ) {
          return false
        }
        if (filter.maxPrice !== undefined && menuItem.price > filter.maxPrice) return false
        return true
      })

      return { cafeteria, items, menuPublished: true }
    })

    return delay(groups)
  }

  public async getWeeklyMenu(args: IGetWeeklyMenuArgs): Promise<IWeeklyMenuDay[]> {
    const cafeteria = SEED_CAFETERIAS.find((entry) => entry.id === args.cafeteriaId)
    if (!cafeteria) return delay([])

    const today = todayIsoDateInZone(cafeteria.timeZone)
    const weekStart = args.weekStart ? mondayOfWeek(args.weekStart) : mondayOfWeek(today)
    const days = Array.from({ length: 5 }, (_, index) => {
      const date = addDays(weekStart, index)
      const published = date === today && Boolean(SEED_TODAYS_MENU_ITEMS[cafeteria.id])
      const seeded = published ? SEED_TODAYS_MENU_ITEMS[cafeteria.id] : []
      const items = args.mealPeriod
        ? seeded.filter((item) => item.mealPeriod === args.mealPeriod)
        : seeded
      return { date, published, items: sortItems(items) }
    })

    return delay(days)
  }

  public async suggestLunch(args: ISuggestLunchArgs): Promise<ILunchSuggestion | undefined> {
    const now = new Date()
    const excluded = new Set(args.excludeDishIds ?? [])
    const candidates: Array<{ cafeteria: ICafeteria; item: IMenuItem }> = []
    SEED_CAFETERIAS.forEach((cafeteria) => {
      const openMinutes = minutesToClose(cafeteria, now)
      if (openMinutes === undefined || openMinutes <= 20) return

      const items = SEED_TODAYS_MENU_ITEMS[cafeteria.id] ?? []
      items.forEach((item) => candidates.push({ cafeteria, item: withSessionRating(item) }))
    })
    const eligible = candidates.filter(({ item }) => {
      if (item.mealPeriod !== "Lunch" || item.isSoldOut || excluded.has(item.id)) return false
      if (
        args.dietaryTags &&
        !args.dietaryTags.every((tag) => item.dietaryTags.includes(tag))
      ) return false
      return args.maxPrice === undefined || item.price <= args.maxPrice
    })

    const scored = eligible.map((candidate) => {
      let score = 0
      const reasons: string[] = []
      if (candidate.item.isSpecial) {
        score += 40
        reasons.push("Chef's special today")
      }
      if (candidate.item.averageRating && (candidate.item.ratingCount ?? 0) >= 5) {
        score += candidate.item.averageRating * 10
        reasons.push(`Rated ${candidate.item.averageRating.toFixed(1)}/5`)
      }
      if (candidate.item.price <= 100) reasons.push("A budget-friendly choice")
      if (reasons.length === 0) reasons.push("Available now and matches your filters")
      return { ...candidate, score, reasons: reasons.slice(0, 3) }
    }).sort((left, right) => right.score - left.score || left.item.price - right.item.price)

    if (!scored[0]) return delay(undefined)
    const { cafeteria, item, reasons } = scored[0]
    return delay({ cafeteria, item, reasons })
  }

  public async getDishDetails(args: IGetDishDetailsArgs): Promise<IMenuItem[]> {
    const allItems = allSeedMenuItems()
    let items = allItems

    if (args.menuItemId) {
      items = items.filter((item) => item.id === args.menuItemId)
    } else if (args.dishName) {
      const needle = args.dishName.trim().toLowerCase()
      items = items.filter((item) => item.title.toLowerCase().includes(needle))
    } else {
      items = []
    }

    if (args.cafeteriaId) {
      items = items.filter((item) => item.cafeteriaId === args.cafeteriaId)
    }

    return delay(items.map(withSessionRating))
  }

  public async findNearestCafeteria(
    args: IFindNearestCafeteriaArgs,
  ): Promise<INearbyCafeteria[]> {
    if (!args.fromBuilding) return delay([])
    const origin = args.fromBuilding.toLowerCase().replace(/\D/g, "")
    const originNumber = origin ? Number(origin) : NaN
    const cafeterias = SEED_CAFETERIAS.filter((cafeteria) => {
      if (!cafeteria.isActive) return false
      return args.openNow === false || getOpenStatus(cafeteria).isOpen
    })

    return delay(cafeterias.map((cafeteria) => {
      const destination = Number(cafeteria.building.replace(/\D/g, ""))
      const walkMinutes = Number.isNaN(originNumber) || Number.isNaN(destination)
        ? 10
        : Math.abs(originNumber - destination) * 4 + 3
      return { cafeteria, walkMinutes }
    }).sort((left, right) => {
      const openDifference =
        Number(getOpenStatus(right.cafeteria).isOpen) -
        Number(getOpenStatus(left.cafeteria).isOpen)
      return openDifference ||
        left.walkMinutes - right.walkMinutes ||
        left.cafeteria.title.localeCompare(right.cafeteria.title)
    }))
  }

  public async getTodaysSpecials(args: IGetTodaysSpecialsArgs): Promise<ISpecialMenuItem[]> {
    const results = SEED_CAFETERIAS.reduce<ISpecialMenuItem[]>((specials, cafeteria) => {
      if (!isRequestedDateToday(cafeteria, args.date)) return specials
      if (args.openNow && !getOpenStatus(cafeteria).isOpen) return specials
      const cafeteriaSpecials = (SEED_TODAYS_MENU_ITEMS[cafeteria.id] ?? [])
        .filter((item) => item.isSpecial && !item.isSoldOut)
        .map((item) => ({ cafeteria, item: withSessionRating(item) }))
      return specials.concat(cafeteriaSpecials)
    }, [])
    return delay(results)
  }

  public async rateDish(args: IRateDishArgs): Promise<IDishRating> {
    if (
      args.stars === undefined ||
      args.stars < 1 ||
      args.stars > 5 ||
      !Number.isFinite(args.stars) ||
      args.stars * 2 !== Math.round(args.stars * 2)
    ) {
      throw new Error("Rating must be between 1 and 5 in half-star increments.")
    }

    const allItems = allSeedMenuItems()
    const item = args.menuItemId
      ? allItems.find((candidate) => candidate.id === args.menuItemId)
      : allItems.find((candidate) =>
          args.dishName &&
          candidate.title.toLowerCase().includes(args.dishName.toLowerCase().trim()),
        )

    if (!item) {
      throw new Error("I couldn't find that dish on today's published menu.")
    }

    const ratings = ratingsByDish.get(item.id) ?? []
    ratings[0] = args.stars
    ratingsByDish.set(item.id, ratings)
    const ratedItem = withSessionRating(item)
    return delay({
      item: ratedItem,
      stars: args.stars,
      averageRating: ratedItem.averageRating,
      ratingCount: ratedItem.ratingCount ?? 0,
    })
  }
}
