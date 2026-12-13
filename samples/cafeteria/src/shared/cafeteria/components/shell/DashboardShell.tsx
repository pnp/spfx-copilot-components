import * as React from "react"
import {
  Caption1,
  SearchBox,
  makeStyles,
  tokens,
} from "@fluentui/react-components"

import type { ICafeteriaNavigation } from "../../hooks/useCafeteriaNavigation"
import type { ICafeteriaStrings } from "../ICafeteriaProps"
import CafeteriaContent from "./CafeteriaContent"
import CafeteriaRail from "../tools/CafeteriaRail"
import DishPanel from "../tools/DishPanel"
import NowServingBoard from "../tools/NowServingBoard"
import { ccVars, ccVisualTokens } from "../../theme/tokens"

const useStyles = makeStyles({
  root: {
    display: "grid",
    gridTemplateRows: "auto minmax(0, 1fr)",
    width: "100%",
    height: "100dvh",
    minHeight: "100dvh",
    maxHeight: "100dvh",
    padding: 0,
    boxSizing: "border-box",
    overflow: "hidden",
    backgroundImage: ccVars.surface,
    color: ccVars.text,
    containerType: "inline-size",
  },
  header: {
    flexShrink: 0,
    padding: "12px 18px 10px",
    color: ccVars.boardForeground,
    backgroundImage: ccVars.board,
  },
  headerLine: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
    minHeight: "26px",
  },
  headerTitle: {
    margin: 0,
    color: ccVars.white,
    fontFamily: ccVisualTokens.fontDisplay,
    fontSize: "22px",
    fontWeight: 850,
    fontStretch: "118%",
    letterSpacing: "-0.015em",
    lineHeight: 1,
  },
  location: {
    color: ccVars.boardFaint,
    fontFamily: ccVisualTokens.fontMono,
    fontSize: "11px",
    fontWeight: 500,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
  },
  search: {
    flex: 1,
    maxWidth: "360px",
    marginLeft: "auto",
    backgroundColor: ccVars.boardGlass,
    borderRadius: tokens.borderRadiusCircular,
    "::after": { border: "none" },
    "> input": {
      color: ccVars.boardFaint,
      fontSize: "12.5px",
    },
    "> span": { color: ccVars.boardFaint },
  },
  body: {
    display: "grid",
    gridTemplateColumns: "272px minmax(0, 1fr) 290px",
    gap: 0,
    minHeight: 0,
    overflow: "hidden",
    height: "100%",
    "@container (max-width: 1020px)": { gridTemplateColumns: "256px minmax(0, 1fr)" },
    "@container (max-width: 700px)": { gridTemplateColumns: "minmax(0, 1fr)" },
  },
  pane: {
    minHeight: 0,
    overflow: "auto",
  },
  rail: {
    borderRight: `1px solid ${ccVars.line}`,
    backgroundColor: ccVars.glass,
    "@container (max-width: 700px)": { display: "none" },
  },
  dishPanel: {
    borderLeft: `1px solid ${ccVars.line}`,
    backgroundColor: ccVars.glass,
    "@container (max-width: 1020px)": { display: "none" },
  },
  content: {
    minWidth: 0,
    minHeight: 0,
    padding: "18px 20px",
    borderRadius: 0,
    containerType: "inline-size",
    backgroundImage: "none",
  },
})

export interface IDashboardShellProps {
  siteTitle: string
  userDisplayName: string
  strings: ICafeteriaStrings
  nav: ICafeteriaNavigation
}

export default function DashboardShell(props: IDashboardShellProps): React.ReactElement {
  const styles = useStyles()
  const { nav } = props
  const activeCafeteriaId =
    nav.view.name === "menu" || nav.view.name === "details"
      ? nav.view.cafeteriaId
      : nav.view.name === "weekly-menu"
        ? nav.view.args.cafeteriaId
        : undefined
  const viewTitles: Record<string, string> = {
    cafeterias: "Cafeterias",
    menu: "Today's menu",
    search: "Search dishes",
    details: "Cafeteria details",
    "weekly-menu": "Week ahead",
    "suggest-lunch": "Suggested for you",
    "dish-details": "Dish details",
    nearest: "Nearest cafeteria",
    specials: "Today's specials",
    "rate-dish": "Rate a dish",
  }

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <div className={styles.headerLine}>
          <div className={styles.headerTitle}>{viewTitles[nav.view.name] ?? "Cafeteria"}</div>
          <Caption1 className={styles.location}>Bengaluru campus · Employee dining</Caption1>
          <SearchBox
            className={styles.search}
            placeholder="Search dishes"
            value={nav.searchFilter.query ?? ""}
            onChange={(_, data) => {
              nav.setSearchFilter({ ...nav.searchFilter, query: data.value })
              nav.goToSearch()
            }}
            onFocus={nav.goToSearch}
            aria-label="Search dishes"
          />
          <Caption1 className={styles.location}>{props.userDisplayName}</Caption1>
        </div>
        <NowServingBoard showLabels />
      </header>
      <div className={styles.body}>
        <div className={`${styles.pane} ${styles.rail}`}>
          <CafeteriaRail activeCafeteriaId={activeCafeteriaId} onOpen={nav.goToMenu} />
        </div>
        <div className={`${styles.pane} ${styles.content}`}>
          <CafeteriaContent nav={nav} />
        </div>
        <div className={`${styles.pane} ${styles.dishPanel}`}>
          <DishPanel onOpenMenu={nav.goToMenu} />
        </div>
      </div>
    </div>
  )
}
