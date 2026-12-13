import * as React from "react"
import { makeStyles, tokens } from "@fluentui/react-components"

import type { IServingWindow } from "../../services/servingWindows"
import { CAMPUS_TIME_ZONE, minuteOfDay } from "../../services/servingWindows"
import { minutesInZone } from "../../services/openStatus"
import { ccVars } from "../../theme/tokens"

const useStyles = makeStyles({
  rail: {
    position: "relative",
    height: "6px",
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: ccVars.boardGlass,
  },
  window: {
    position: "absolute",
    top: 0,
    bottom: 0,
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: ccVars.railFuture,
  },
  current: { backgroundColor: ccVars.lime },
  past: { backgroundColor: ccVars.railPast },
  needle: {
    position: "absolute",
    top: "-4px",
    bottom: "-4px",
    width: "2px",
    borderRadius: "2px",
    backgroundColor: ccVars.white,
  },
})

export default function DayRail(props: {
  windows: IServingWindow[]
  now: Date
}): React.ReactElement {
  const styles = useStyles()
  const start = 5 * 60
  const end = 24 * 60
  const current = minutesInZone(props.now, CAMPUS_TIME_ZONE)
  const percent = (value: number): number =>
    ((Math.max(start, Math.min(end, value)) - start) / (end - start)) * 100

  return (
    <div className={styles.rail} aria-hidden="true">
      {props.windows.map((window) => {
        const windowStart = minuteOfDay(window.start)
        const windowEnd = minuteOfDay(window.end)
        const className =
          current >= windowStart && current < windowEnd
            ? `${styles.window} ${styles.current}`
            : current >= windowEnd
              ? `${styles.window} ${styles.past}`
              : styles.window
        return (
          <span
            key={window.mealPeriod}
            className={className}
            style={{
              left: `${percent(windowStart)}%`,
              width: `${percent(windowEnd) - percent(windowStart)}%`,
            }}
          />
        )
      })}
      <span className={styles.needle} style={{ left: `${percent(current)}%` }} />
    </div>
  )
}
