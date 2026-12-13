jest.mock("../hooks/useDataQuery", () => ({ useDataQuery: jest.fn() }))
jest.mock("./menu/MenuView", () => ({
  __esModule: true,
  default: jest.fn(() => null),
}))
jest.mock("@fluentui/react-components", () => {
  const actual = jest.requireActual<typeof import("@fluentui/react-components")>("@fluentui/react-components")
  const react = jest.requireActual<typeof import("react")>("react")
  return {
    ...actual,
    SearchBox: jest.fn((props) => react.createElement(actual.SearchBox, props)),
    Button: jest.fn((props) => react.createElement(actual.Button, props)),
  }
})

import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { Button, SearchBox } from "@fluentui/react-components"
import { useCafeteriaNavigation, type ICafeteriaNavigation } from "../hooks/useCafeteriaNavigation"
import { useDataQuery } from "../hooks/useDataQuery"
import { SEED_CAFETERIAS, SEED_TODAYS_MENU_ITEMS, NORTHSIDE_KITCHEN_ID, SPICE_ROUTE_ID } from "../services/seedData"
import CafeteriaContent from "./shell/CafeteriaContent"
import MenuView from "./menu/MenuView"
import DishRow from "./menu/DishRow"
import FilterRail from "./search/FilterRail"
import SearchView from "./search/SearchView"
import OpenStatusBadge from "./cafeterias/OpenStatusBadge"
import CafeteriaDetailsView from "./details/CafeteriaDetailsView"
import RatingInput from "./tools/RatingInput"
import { TodaysSpecialsView, WeeklyMenuView } from "./tools/ToolViews"
import DashboardShell from "./shell/DashboardShell"
import NowServingBoard from "./tools/NowServingBoard"
import DishPanel from "./tools/DishPanel"
import * as servingWindows from "../services/servingWindows"

const mockQuery = useDataQuery as jest.MockedFunction<typeof useDataQuery>
const mockMenuView = MenuView as jest.MockedFunction<typeof MenuView>
const mockButton = Button as jest.MockedFunction<typeof Button>
const mockSearchBox = SearchBox as jest.MockedFunction<typeof SearchBox>

describe("Cafeteria views", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("preserves the selected date when changing cafeterias", () => {
    const nav: ICafeteriaNavigation = {
      view: { name: "menu", cafeteriaId: SPICE_ROUTE_ID, date: "2026-10-23" },
      activeSection: "menu",
      cafeteriaListFilter: {},
      searchFilter: {},
      setCafeteriaListFilter: jest.fn(),
      setSearchFilter: jest.fn(),
      goToCafeterias: jest.fn(),
      goToMenu: jest.fn(),
      goToSearch: jest.fn(),
      goToDetails: jest.fn(),
      goToDishDetails: jest.fn(),
    }

    renderToStaticMarkup(<CafeteriaContent nav={nav} />)
    mockMenuView.mock.calls[0][0].onCafeteriaChange(NORTHSIDE_KITCHEN_ID)

    expect(nav.goToMenu).toHaveBeenCalledWith(NORTHSIDE_KITCHEN_ID, "2026-10-23")
  })

  it("associates the dietary dropdown with its visible label", () => {
    const html = renderToStaticMarkup(
      <FilterRail filter={{}} cafeterias={SEED_CAFETERIAS} onChange={jest.fn()} />,
    )

    expect(html).toContain('for="search-dietary-needs"')
    expect(html).toContain('id="search-dietary-needs"')
  })

  it("shows an unpublished-menu notice instead of a false zero-match result", () => {
    const cafeteria = SEED_CAFETERIAS.find((entry) => entry.id === NORTHSIDE_KITCHEN_ID)!
    mockQuery.mockReturnValueOnce({ data: SEED_CAFETERIAS, loading: false, error: undefined })
    mockQuery.mockReturnValueOnce({
      data: [{ cafeteria, items: [], menuPublished: false }],
      loading: false,
      error: undefined,
    })

    const html = renderToStaticMarkup(
      <SearchView filter={{ date: "2026-10-23" }} onFilterChange={jest.fn()} onViewMenu={jest.fn()} />,
    )

    expect(html).toContain("No menu published yet")
    expect(html).toContain("Northside Kitchen")
    expect(html).toContain("2026-10-23")
    expect(html).not.toContain("No dishes match")
  })

  it("labels closed hours as today's hours rather than the next opening", () => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date("2026-10-23T16:00:00Z"))
    try {
      const html = renderToStaticMarkup(<OpenStatusBadge cafeteria={SEED_CAFETERIAS[0]} />)

      expect(html).toContain("Closed")
      expect(html).toContain("today&#x27;s hours")
      expect(html).not.toContain("opens")
    } finally {
      jest.useRealTimers()
    }
  })

  it("does not display a selected rating before the user chooses one", () => {
    const html = renderToStaticMarkup(
      <RatingInput itemName="Paneer Butter Masala" value={0} onChange={jest.fn()} />,
    )

    expect(html).toContain('role="radiogroup"')
    expect(html).not.toContain('checked=""')
  })

  it.each([
    ["2026-10-19", false],
    ["2026-10-22", true],
  ])("labels %s as Today only when it is the cafeteria's current date", (date, isToday) => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date("2026-10-22T12:00:00Z"))
    try {
      mockQuery.mockReturnValueOnce({
        data: [{ date, published: false, items: [] }],
        loading: false,
        error: undefined,
      })
      mockQuery.mockReturnValueOnce({ data: SEED_CAFETERIAS, loading: false, error: undefined })

      const html = renderToStaticMarkup(
        <WeeklyMenuView args={{ cafeteriaId: SPICE_ROUTE_ID }} onSelectDay={jest.fn()} />,
      )

      expect(html.includes(">Today<")).toBe(isToday)
    } finally {
      jest.useRealTimers()
    }
  })

  it("labels unspecified specials dates as Today instead of a fixed mockup date", () => {
    mockQuery.mockReturnValueOnce({
      data: [{
        cafeteria: SEED_CAFETERIAS[0],
        item: SEED_TODAYS_MENU_ITEMS[SPICE_ROUTE_ID][0],
      }],
      loading: false,
      error: undefined,
    })

    const html = renderToStaticMarkup(
      <TodaysSpecialsView args={{}} onViewMenu={jest.fn()} />,
    )

    expect(html).toContain(">Today<")
    expect(html).not.toContain("Wednesday")
    expect(html).not.toContain("2 December")
  })

  it("shows the cafeteria's published payment methods in its details", () => {
    mockQuery.mockReturnValueOnce({
      data: SEED_CAFETERIAS[0],
      loading: false,
      error: undefined,
    })

    const html = renderToStaticMarkup(
      <CafeteriaDetailsView cafeteriaId={SPICE_ROUTE_ID} onViewMenu={jest.fn()} />,
    )

    expect(html).toContain("Payment methods")
    for (const method of SEED_CAFETERIAS[0].paymentMethods) {
      expect(html).toContain(method)
    }
  })

  it.each([false, true])("renders a dish action only when selection is supported: %s", (interactive) => {
    const item = {
      ...SEED_TODAYS_MENU_ITEMS[SPICE_ROUTE_ID][0],
      dietaryTags: ["Vegetarian", "GlutenFree", "NutFree"] as const,
    }
    const html = renderToStaticMarkup(
      <DishRow
        item={{ ...item, dietaryTags: [...item.dietaryTags] }}
        onSelect={interactive ? jest.fn() : undefined}
      />,
    )

    expect(html.includes("<button")).toBe(interactive)
    expect(html).toContain('aria-label="Vegetarian"')
    expect(html).toContain("Gluten-free")
    expect(html).toContain("Nut-free")
    expect(html).not.toContain(`aria-label="${item.title},`)
  })

  it.each(["Breakfast", "Lunch"] as const)(
    "shows a populated meal tab when the initial selection is %s",
    (initialPeriod) => {
      const currentWindow = jest.spyOn(servingWindows, "getServingWindow")
        .mockReturnValue({ mealPeriod: initialPeriod, start: "07:00", end: "15:00" })
      try {
        const RealMenuView = jest.requireActual<typeof import("./menu/MenuView")>("./menu/MenuView").default
        const lunch = SEED_TODAYS_MENU_ITEMS[SPICE_ROUTE_ID].find((item) => item.mealPeriod === "Lunch")!
        mockQuery.mockReturnValueOnce({ data: SEED_CAFETERIAS, loading: false, error: undefined })
        mockQuery.mockReturnValueOnce({
          data: { published: true, items: [lunch] },
          loading: false,
          error: undefined,
        })

        const html = renderToStaticMarkup(
          <RealMenuView
            cafeteriaId={SPICE_ROUTE_ID}
            onCafeteriaChange={jest.fn()}
            onDateChange={jest.fn()}
            onViewDetails={jest.fn()}
          />,
        )
        const selectedTabs = html.match(/<button\b[^>]*aria-pressed="true"[^>]*>[\s\S]*?<\/button>/g)

        expect(selectedTabs).toHaveLength(1)
        expect(selectedTabs?.[0]).toContain("Lunch")
        expect(selectedTabs?.[0]).not.toContain("disabled")
        expect(html).toContain(lunch.title)
      } finally {
        currentWindow.mockRestore()
      }
    },
  )

  it("uses the campus clock for the serving board and the cafeteria clock for closing", () => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date("2026-10-22T12:00:00Z"))
    try {
      const board = renderToStaticMarkup(<NowServingBoard />)
      expect(board).toContain(">Snacks<")
      expect(board).toContain("30m left")
      expect(board).toContain("65.78947368421053%")

      mockQuery.mockReturnValueOnce({ data: SEED_CAFETERIAS[0], loading: false, error: undefined })
      const details = renderToStaticMarkup(
        <CafeteriaDetailsView cafeteriaId={SPICE_ROUTE_ID} onViewMenu={jest.fn()} />,
      )
      expect(details).toContain("3h 30m from now.")
    } finally {
      jest.useRealTimers()
    }
  })

  it.each([
    ["Asia/Kolkata", "Snacks"],
    ["America/New_York", "Breakfast"],
  ])("selects the current meal in %s rather than the viewer's time zone", (timeZone, meal) => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date("2026-10-22T12:00:00Z"))
    try {
      const RealMenuView = jest.requireActual<typeof import("./menu/MenuView")>("./menu/MenuView").default
      mockQuery.mockReturnValueOnce({
        data: [{ ...SEED_CAFETERIAS[0], timeZone }], loading: false, error: undefined,
      })
      mockQuery.mockReturnValueOnce({
        data: { published: true, items: SEED_TODAYS_MENU_ITEMS[SPICE_ROUTE_ID] },
        loading: false, error: undefined,
      })
      const html = renderToStaticMarkup(
        <RealMenuView cafeteriaId={SPICE_ROUTE_ID} onCafeteriaChange={jest.fn()}
          onDateChange={jest.fn()} onViewDetails={jest.fn()} />,
      )
      const selected = html.match(/<button\b[^>]*aria-pressed="true"[^>]*>[\s\S]*?<\/button>/g)
      expect(selected).toHaveLength(1)
      expect(selected?.[0]).toContain(meal)
    } finally {
      jest.useRealTimers()
    }
  })

  it("does not label finished lunch specials as current or upcoming service", () => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date("2026-10-22T13:30:00Z"))
    try {
      const cafeteria = SEED_CAFETERIAS[0]
      const item = SEED_TODAYS_MENU_ITEMS[SPICE_ROUTE_ID].find((entry) => entry.mealPeriod === "Lunch")!
      mockQuery.mockReturnValue({ data: [{ cafeteria, item }], loading: false, error: undefined })
      const html = renderToStaticMarkup(<TodaysSpecialsView args={{}} onViewMenu={jest.fn()} />)
      expect(html).toContain("0 chef&#x27;s specials serving now")
      expect(html).toContain("0 more later today")
      expect(html).toContain("Service finished")
      const panel = renderToStaticMarkup(<DishPanel onOpenMenu={jest.fn()} />)
      expect(panel).not.toContain(item.title)
    } finally {
      jest.useRealTimers()
    }
  })

  it("keeps a usable dashboard search route after opening a menu", () => {
    let navigation: ICafeteriaNavigation | undefined
    const goToSearch = jest.fn()
    const setSearchFilter = jest.fn()
    const CaptureShell = (): React.ReactElement => {
      const nav = useCafeteriaNavigation({ name: "menu", cafeteriaId: SPICE_ROUTE_ID }, {}, {})
      navigation = { ...nav, goToSearch, setSearchFilter }
      return <DashboardShell siteTitle="" userDisplayName="" strings={{
        AppTitle: "", GreetingPrefix: "", ExpandButtonLabel: "",
      }} nav={navigation} />
    }
    mockQuery.mockReturnValue({ data: [], loading: false, error: undefined })
    renderToStaticMarkup(<CaptureShell />)
    const props = mockSearchBox.mock.calls[0][0]
    expect(props.disabled).not.toBe(true)
    expect(props.onFocus).toBe(navigation?.goToSearch)
    props.onChange?.({} as React.ChangeEvent<HTMLInputElement>, { value: "soup" })
    expect(setSearchFilter).toHaveBeenCalledWith({ query: "soup" })
    expect(goToSearch).toHaveBeenCalled()
  })

  it("opens the recommended dish's details instead of its cafeteria menu", () => {
    const cafeteria = SEED_CAFETERIAS[0]
    const item = SEED_TODAYS_MENU_ITEMS[SPICE_ROUTE_ID][0]
    const goToDishDetails = jest.fn()
    const goToMenu = jest.fn()
    mockQuery.mockReturnValue({ data: { cafeteria, item, reasons: [] }, loading: false, error: undefined })
    const CaptureContent = (): React.ReactElement => {
      const nav = useCafeteriaNavigation({ name: "suggest-lunch", args: {} }, {}, {})
      return <CafeteriaContent nav={{ ...nav, goToDishDetails, goToMenu }} />
    }
    renderToStaticMarkup(<CaptureContent />)
    const button = mockButton.mock.calls.find(([props]) => props.children === "Allergens & details")?.[0]
    expect(button?.onClick).toBeDefined()
    button?.onClick?.({} as React.MouseEvent<HTMLButtonElement & HTMLAnchorElement>)
    expect(goToDishDetails).toHaveBeenCalledWith(item.id)
    expect(goToMenu).not.toHaveBeenCalled()
  })
})
