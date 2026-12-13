import { SyntheticCafeteriaDataService } from "./SyntheticCafeteriaDataService"
import { NORTHSIDE_KITCHEN_ID, SEED_CAFETERIAS, SEED_TODAYS_MENU_ITEMS, SPICE_ROUTE_ID } from "./seedData"
import { getOpenStatus } from "./openStatus"
import { getMealServiceStatus, getNextServingWindow, getServingWindow } from "./servingWindows"
import type { IMenuItem } from "../models"

describe("SyntheticCafeteriaDataService", () => {
  const service = new SyntheticCafeteriaDataService()

  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date("2026-10-22T12:00:00Z"))
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it("requires every selected dietary tag", async () => {
    const result = service.searchMenuItems({ dietaryTags: ["Vegan", "GlutenFree"] })
    jest.runAllTimers()
    const groups = await result
    const items = groups.reduce<IMenuItem[]>((all, group) => all.concat(group.items), [])

    expect(items.length).toBeGreaterThan(0)
    expect(items.every((item) =>
      item.dietaryTags.includes("Vegan") && item.dietaryTags.includes("GlutenFree"),
    )).toBe(true)
    expect(items.map((item) => item.title)).not.toContain("Masala Dosa")
    expect(items.map((item) => item.title)).not.toContain("Tofu Pad Thai")
  })

  it("preserves a zero price limit without treating menus as unpublished", async () => {
    const result = service.searchMenuItems({ cafeteriaId: SPICE_ROUTE_ID, maxPrice: 0 })
    jest.runAllTimers()

    expect(await result).toEqual([
      expect.objectContaining({ menuPublished: true, items: [] }),
    ])
  })

  it("distinguishes unpublished menus from published menus with no matching dishes", async () => {
    const result = service.searchMenuItems({ query: "no-such-dish" })
    jest.runAllTimers()
    const groups = await result

    expect(groups.find((group) => group.cafeteria.id === NORTHSIDE_KITCHEN_ID))
      .toEqual(expect.objectContaining({ menuPublished: false, items: [] }))
    expect(groups.find((group) => group.cafeteria.id === SPICE_ROUTE_ID))
      .toEqual(expect.objectContaining({ menuPublished: true, items: [] }))
  })

  it("reports menus as unpublished for dates without seeded data", async () => {
    const result = service.searchMenuItems({ date: "2026-10-23" })
    jest.runAllTimers()
    const groups = await result

    expect(groups.length).toBeGreaterThan(0)
    expect(groups.every((group) => !group.menuPublished && group.items.length === 0)).toBe(true)
  })

  it("restores all cafeterias when the building filter is cleared", async () => {
    const filtered = service.listCafeterias({ building: "Building 4" })
    const cleared = service.listCafeterias({ building: undefined })
    jest.runAllTimers()
    const filteredCafeterias = await filtered
    const allCafeterias = await cleared

    expect(filteredCafeterias).toHaveLength(2)
    expect(allCafeterias.length).toBeGreaterThan(filteredCafeterias.length)
    expect(filteredCafeterias.every((cafeteria) => cafeteria.building === "Building 4")).toBe(true)
  })

  it("returns a five-day working week with unpublished-day states", async () => {
    const result = service.getWeeklyMenu({ cafeteriaId: SPICE_ROUTE_ID, mealPeriod: "Lunch" })
    jest.runAllTimers()
    const days = await result

    expect(days).toHaveLength(5)
    expect(days.filter((day) => day.published)).toHaveLength(1)
    expect(days.some((day) => !day.published && day.items.length === 0)).toBe(true)
  })

  it("recommends one available dish that satisfies all lunch filters", async () => {
    const result = service.suggestLunch({ dietaryTags: ["Vegan"], maxPrice: 100 })
    jest.runAllTimers()
    const suggestion = await result

    expect(suggestion).toBeDefined()
    expect(suggestion?.item.mealPeriod).toBe("Lunch")
    expect(suggestion?.item.isSoldOut).not.toBe(true)
    expect(suggestion?.item.dietaryTags).toContain("Vegan")
    expect(suggestion?.item.price).toBeLessThanOrEqual(100)
    expect(suggestion?.reasons.length).toBeGreaterThan(0)
  })

  it("returns dish ingredients and confirmed allergen information", async () => {
    const result = service.getDishDetails({ dishName: "Paneer Butter Masala", allergen: "Dairy" })
    jest.runAllTimers()
    const matches = await result

    expect(matches).toHaveLength(1)
    expect(matches[0].ingredients).toContain("Paneer")
    expect(matches[0].allergens).toContain("Dairy")
    expect(matches[0].allergensConfirmed).toBe(true)
  })

  it("orders nearby cafeterias by estimated walking time", async () => {
    const result = service.findNearestCafeteria({ fromBuilding: "Building 7", openNow: false })
    jest.runAllTimers()
    const nearby = await result

    expect(nearby.length).toBeGreaterThan(1)
    expect(nearby.every((entry, index) => {
      if (index === 0) return true
      const previousOpen = getOpenStatus(nearby[index - 1].cafeteria).isOpen
      const currentOpen = getOpenStatus(entry.cafeteria).isOpen
      if (previousOpen !== currentOpen) return previousOpen
      return nearby[index - 1].walkMinutes <= entry.walkMinutes
    })).toBe(true)
  })

  it("excludes sold-out dishes from today's specials", async () => {
    const result = service.getTodaysSpecials({})
    jest.runAllTimers()
    const specials = await result

    expect(specials.length).toBeGreaterThan(0)
    expect(specials.every(({ item }) => item.isSpecial && !item.isSoldOut)).toBe(true)
  })

  it("uses the unknown-location fallback when the starting building has no number", async () => {
    const result = service.findNearestCafeteria({ fromBuilding: "Headquarters", openNow: false })
    jest.runAllTimers()
    const nearby = await result

    expect(nearby.length).toBeGreaterThan(0)
    expect(nearby.every((entry) => entry.walkMinutes === 10)).toBe(true)
  })

  it("replaces the current user's rating for the same dish", async () => {
    const first = service.rateDish({ dishName: "Paneer Butter Masala", stars: 2 })
    jest.runAllTimers()
    const firstReceipt = await first
    const replacement = service.rateDish({ dishName: "Paneer Butter Masala", stars: 5 })
    jest.runAllTimers()
    const receipt = await replacement

    expect(receipt.stars).toBe(5)
    expect(receipt.ratingCount).toBe(firstReceipt.ratingCount)
  })

  it("applies a saved rating to every dish read without changing seed totals", async () => {
    const item = SEED_TODAYS_MENU_ITEMS[SPICE_ROUTE_ID]
      .find((candidate) => candidate.title === "Paneer Butter Masala")!
    const seedCount = item.ratingCount!
    const seedAverage = item.averageRating!
    const save = service.rateDish({ menuItemId: item.id, stars: 1 })
    jest.runAllTimers()
    const receipt = await save
    const excluded = Object.keys(SEED_TODAYS_MENU_ITEMS).reduce<string[]>(
      (ids, cafeteriaId) => ids.concat(SEED_TODAYS_MENU_ITEMS[cafeteriaId]
        .filter((candidate) => candidate.id !== item.id)
        .map((candidate) => candidate.id)),
      [],
    )
    const reads = Promise.all([
      service.getMenu({ cafeteriaId: SPICE_ROUTE_ID }),
      service.searchMenuItems({ cafeteriaId: SPICE_ROUTE_ID }),
      service.getWeeklyMenu({ cafeteriaId: SPICE_ROUTE_ID }),
      service.getDishDetails({ menuItemId: item.id }),
      service.getTodaysSpecials({}),
      service.suggestLunch({ excludeDishIds: excluded }),
    ])
    jest.runAllTimers()
    const [menu, search, week, details, specials, suggestion] = await reads
    const results = [
      receipt.item,
      menu.items.find((candidate) => candidate.id === item.id),
      search[0].items.find((candidate) => candidate.id === item.id),
      week.find((day) => day.published)?.items.find((candidate) => candidate.id === item.id),
      details[0],
      specials.find((special) => special.item.id === item.id)?.item,
      suggestion?.item,
    ]
    for (const result of results) {
      expect(result?.ratingCount).toBe(seedCount + 1)
      expect(result?.averageRating).toBeCloseTo((seedAverage * seedCount + 1) / (seedCount + 1))
    }
    expect(suggestion?.reasons).toContain(`Rated ${receipt.averageRating!.toFixed(1)}/5`)

    const replace = service.rateDish({ menuItemId: item.id, stars: 5 })
    jest.runAllTimers()
    await replace
    const subsequent = service.getDishDetails({ menuItemId: item.id })
    jest.runAllTimers()
    const [updated] = await subsequent
    expect(updated.ratingCount).toBe(seedCount + 1)
    expect(updated.averageRating).toBeCloseTo((seedAverage * seedCount + 5) / (seedCount + 1))
    expect(item.ratingCount).toBe(seedCount)
    expect(item.averageRating).toBe(seedAverage)
  })

  it("uses explicit campus and cafeteria zones for meal windows", () => {
    const now = new Date("2026-10-22T12:00:00Z")
    expect(getServingWindow(now)?.mealPeriod).toBe("Snacks")
    expect(getNextServingWindow(now)?.mealPeriod).toBe("Dinner")
    expect(getServingWindow(now, "America/New_York")?.mealPeriod).toBe("Breakfast")
    expect(getNextServingWindow(now, "America/New_York")?.mealPeriod).toBe("Lunch")
  })

  it.each([
    ["2026-10-22T05:45:00Z", "upcoming"],
    ["2026-10-22T06:00:00Z", "current"],
    ["2026-10-22T09:30:00Z", "finished"],
    ["2026-10-22T13:30:00Z", "finished"],
  ])("classifies lunch at %s as %s even when the cafeteria is open", (instant, expected) => {
    expect(getMealServiceStatus(SEED_CAFETERIAS[0], "Lunch", new Date(instant))).toBe(expected)
  })

  it("does not advertise service outside opening hours or during a closure override", () => {
    const cafeteria = SEED_CAFETERIAS[0]
    const now = new Date("2026-10-22T07:00:00Z")
    expect(getMealServiceStatus({
      ...cafeteria, closureNotice: "Kitchen closed", closureUntil: "2026-10-22",
    }, "Lunch", now)).toBe("closed")
    expect(getMealServiceStatus({
      ...cafeteria, openingHours: { ...cafeteria.openingHours, thu: ["16:00", "18:00"] },
    }, "Lunch", now)).toBe("closed")
    expect(getMealServiceStatus({
      ...cafeteria, openingHours: { ...cafeteria.openingHours, thu: ["13:00", "14:00"] },
    }, "Lunch", now)).toBe("upcoming")
    expect(getMealServiceStatus({
      ...cafeteria, openingHours: { ...cafeteria.openingHours, thu: ["11:30", "12:00"] },
    }, "Lunch", now)).toBe("finished")
  })
})
