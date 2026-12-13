import * as React from "react"
import { Caption1, makeStyles } from "@fluentui/react-components"

import type { ICafeteria } from "../../models"
import { getOpenStatus } from "../../services"
import { ccVars } from "../../theme/tokens"

const useStyles = makeStyles({
  root: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    color: ccVars.muted,
  },
  dot: {
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    backgroundColor: "currentColor",
  },
  open: { color: ccVars.leafInk },
  closed: { color: ccVars.muted },
})

function formatTime(time: string): string {
  const [hourText, minute] = time.split(":")
  const hour = Number(hourText)
  return `${hour % 12 || 12}${minute === "00" ? "" : `:${minute}`} ${hour >= 12 ? "PM" : "AM"}`
}

export default function StatusLine(props: { cafeteria: ICafeteria }): React.ReactElement {
  const styles = useStyles()
  const status = getOpenStatus(props.cafeteria)
  const text = status.isOpen && status.todayHours
    ? `Open till ${formatTime(status.todayHours[1])}`
    : status.closureNotice
      ? "Temporarily closed"
      : status.todayHours
        ? `Closed · today's hours ${formatTime(status.todayHours[0])} – ${formatTime(status.todayHours[1])}`
        : "Closed today"
  return (
    <div className={`${styles.root} ${status.isOpen ? styles.open : styles.closed}`}>
      <span className={styles.dot} aria-hidden="true" />
      <Caption1>{text}</Caption1>
    </div>
  )
}
