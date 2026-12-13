import * as React from "react"
import { Card, makeStyles, tokens } from "@fluentui/react-components"

import type { ICafeteriaNavigation } from "../../hooks/useCafeteriaNavigation"
import type { ICafeteriaStrings } from "../ICafeteriaProps"
import CafeteriaContent from "./CafeteriaContent"
import CardFooter from "../tools/CardFooter"

const useStyles = makeStyles({
  root: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalM,
    padding: "14px",
  },
  scrollArea: {
    maxHeight: "620px",
    overflowY: "auto",
  },
  card: {
    backgroundColor: "transparent",
    boxShadow: "none",
    border: "none",
    maxWidth: "620px",
    margin: "0 auto",
  },
})

export interface IInlineShellProps {
  siteTitle: string
  userDisplayName: string
  strings: ICafeteriaStrings
  nav: ICafeteriaNavigation
  onExpand: () => void
}

/**
 * Compact single-card layout used when the host renders this component
 * `inline` in the chat thread. The full sidebar-nav dashboard is reserved for
 * `fullscreen` (see `DashboardShell`) — inline just shows the current view in
 * a scrollable card with a button to pop out to the full experience.
 */
export default function InlineShell(props: IInlineShellProps): React.ReactElement {
  const styles = useStyles()

  return (
    <div className={styles.root}>
      <Card className={styles.card}>
        <div className={styles.scrollArea}>
          <CafeteriaContent nav={props.nav} />
        </div>
        {props.nav.view.name !== "rate-dish" && <CardFooter onOpenFullView={props.onExpand} />}
      </Card>
    </div>
  )
}
