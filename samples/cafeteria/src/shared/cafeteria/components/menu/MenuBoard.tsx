import * as React from "react"
import { makeStyles, tokens } from "@fluentui/react-components"
import { Fade, Stagger } from "@fluentui/react-motion-components-preview"

import type { IMenuItem } from "../../models"
import { MEAL_PERIOD_ORDER } from "../../models"
import SectionHeader from "../tools/SectionHeader"
import DishRow from "./DishRow"

const useStyles = makeStyles({
  root: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalXL,
  },
  grid: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingHorizontalM,
  },
})

export interface IMenuBoardProps {
  items: IMenuItem[]
}

export default function MenuBoard(props: IMenuBoardProps): React.ReactElement {
  const styles = useStyles()

  const sections = React.useMemo(() => {
    return MEAL_PERIOD_ORDER.map((period) => ({
      period,
      items: props.items
        .filter((item) => item.mealPeriod === period)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    })).filter((section) => section.items.length > 0)
  }, [props.items])

  return (
    <div className={styles.root}>
      {sections.map((section) => (
        <section key={section.period}>
          <SectionHeader label={section.period} count={section.items.length} />
          <div className={styles.grid}>
            <Stagger visible itemDelay={40}>
              {section.items.map((item) => (
                <Fade key={item.id} appear>
                  <DishRow item={item} />
                </Fade>
              ))}
            </Stagger>
          </div>
        </section>
      ))}
    </div>
  )
}
