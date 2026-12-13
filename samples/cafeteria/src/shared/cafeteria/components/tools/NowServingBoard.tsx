import * as React from "react"
import { Caption1, makeStyles, tokens } from "@fluentui/react-components"

import { ccVars, ccVisualTokens } from "../../theme/tokens"
import {
  CAMPUS_SERVING_WINDOWS,
  getNextServingWindow,
  getServingWindow,
  minuteOfDay,
} from "../../services/servingWindows"
import DayRail from "./DayRail"

const useStyles = makeStyles({
  board: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalXS,
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
    color: ccVars.boardForeground,
    backgroundImage: ccVars.board,
    fontFamily: ccVisualTokens.fontMono,
  },
  fullscreen: {
    padding: "10px 0 0",
    backgroundImage: "none",
  },
  row: {
    display: "flex",
    alignItems: "center",
    gap: tokens.spacingHorizontalS,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    fontSize: "11px",
  },
  dot: {
    width: "8px",
    height: "8px",
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: ccVars.lime,
  },
  meal: { color: ccVars.lime, fontWeight: tokens.fontWeightSemibold },
  spacer: { flex: 1 },
  dim: { color: ccVars.boardMuted },
})

function formatTime(date: Date): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: date.getMinutes() === 0 ? undefined : "2-digit",
  }).format(date)
}

function formatClock(time: string): string {
  const [hour, minute] = time.split(":").map(Number)
  return `${hour % 12 || 12}${minute ? `:${minute < 10 ? "0" : ""}${minute}` : ""} ${hour >= 12 ? "PM" : "AM"}`
}

export default function NowServingBoard(props: { showLabels?: boolean }): React.ReactElement {
  const styles = useStyles()
  const [now, setNow] = React.useState(() => new Date())
  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const meal = getServingWindow(now)
  const nextMeal = getNextServingWindow(now)
  const end = meal ? new Date(now) : undefined
  if (end && meal) {
    end.setHours(Math.floor(minuteOfDay(meal.end) / 60), minuteOfDay(meal.end) % 60, 0, 0)
  }
  const remaining = end ? Math.max(0, Math.round((end.getTime() - now.getTime()) / 60_000)) : 0
  const remainingLabel = remaining >= 60
    ? `${Math.floor(remaining / 60)}h${remaining % 60 ? ` ${remaining % 60}m` : ""} left`
    : `${remaining}m left`

  return (
    <div className={`${styles.board} ${props.showLabels ? styles.fullscreen : ""}`} role="status" aria-live="polite">
      <div className={styles.row}>
        <span className={styles.dot} aria-hidden="true" />
        <Caption1>{meal ? "Now serving ·" : "Between meals"}</Caption1>
        {meal && <Caption1 className={styles.meal}>{meal.mealPeriod}</Caption1>}
        <Caption1 className={styles.dim}>· Campus</Caption1>
        <span className={styles.spacer} />
        <Caption1>
          {meal && end
            ? <>till <strong className={styles.meal}>{formatTime(end)}</strong> · {remainingLabel}</>
            : nextMeal
              ? <>next <strong className={styles.meal}>{nextMeal.mealPeriod}</strong> at {formatClock(nextMeal.start)}</>
              : "Done for today"}
        </Caption1>
      </div>
      <DayRail windows={CAMPUS_SERVING_WINDOWS} now={now} />
      {props.showLabels && (
        <div style={{ display: "flex", justifyContent: "space-around", color: ccVars.boardMuted, fontSize: "9.5px", letterSpacing: "0.06em" }}>
          {CAMPUS_SERVING_WINDOWS.map((window) => <span key={window.mealPeriod}>{window.mealPeriod}</span>)}
        </div>
      )}
    </div>
  )
}
