import * as React from "react"
import { makeStyles } from "@fluentui/react-components"

import type { IMenuItem } from "../../models"
import { ccVars } from "../../theme/tokens"

const useStyles = makeStyles({
  mark: {
    width: "14px",
    height: "14px",
    border: `1.6px solid ${ccVars.veg}`,
    borderRadius: "3px",
    display: "inline-grid",
    placeItems: "center",
    flexShrink: 0,
    backgroundColor: ccVars.plate,
  },
  dot: {
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    backgroundColor: ccVars.veg,
  },
  nonVegetarian: { border: `1.6px solid ${ccVars.nonveg}` },
  triangle: {
    width: 0,
    height: 0,
    borderLeft: "4px solid transparent",
    borderRight: "4px solid transparent",
    borderBottom: `7px solid ${ccVars.nonveg}`,
  },
})

export interface IVegMarkProps {
  item: IMenuItem
}

export default function VegMark(props: IVegMarkProps): React.ReactElement {
  const styles = useStyles()
  const vegetarian =
    props.item.dietaryTags.includes("Vegetarian") ||
    props.item.dietaryTags.includes("Vegan")
  return (
    <span
      className={`${styles.mark} ${vegetarian ? "" : styles.nonVegetarian}`}
      role="img"
      aria-label={vegetarian ? "Vegetarian" : "Non-vegetarian"}
    >
      <span aria-hidden="true" className={vegetarian ? styles.dot : styles.triangle} />
    </span>
  )
}
