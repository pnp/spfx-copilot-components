import * as React from "react"
import { Badge, Button, Caption1, makeStyles, tokens } from "@fluentui/react-components"
import { FaStar } from "react-icons/fa6"

import type { IMenuItem } from "../../models"
import { ccVars, ccVisualTokens } from "../../theme/tokens"
import FoodImage from "../tools/FoodImage"
import VegMark from "../tools/VegMark"
import DietaryBadge from "./DietaryBadge"

const useStyles = makeStyles({
  row: {
    width: "100%",
    display: "grid",
    gridTemplateColumns: "64px minmax(0, 1fr) auto",
    alignItems: "center",
    gap: tokens.spacingHorizontalM,
    padding: tokens.spacingHorizontalS,
    textAlign: "left",
    justifyContent: "stretch",
    borderRadius: ccVisualTokens.radiusL,
    border: `1px solid ${ccVars.line}`,
    backgroundColor: ccVars.plate,
    transitionProperty: "border-color, box-shadow, transform",
    transitionDuration: "150ms",
    ":hover": {
      transform: "translateY(-1px)",
      boxShadow: tokens.shadow4,
    },
    "@media (prefers-reduced-motion: reduce)": {
      transitionProperty: "none",
      transform: "none",
    },
  },
  soldOut: { opacity: 0.62 },
  copy: { minWidth: 0, display: "flex", flexDirection: "column", gap: "3px" },
  name: {
    display: "flex",
    alignItems: "center",
    gap: "7px",
    color: ccVars.text,
    fontWeight: 650,
    fontSize: "14px",
  },
  truncate: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  description: { color: ccVars.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  meta: { display: "flex", gap: tokens.spacingHorizontalS, alignItems: "center", flexWrap: "wrap" },
  price: { fontFamily: ccVisualTokens.fontMono, fontWeight: 600, fontSize: "14px", color: ccVars.text },
  rating: { display: "flex", alignItems: "center", gap: "3px", color: ccVars.star },
})

export interface IDishRowProps {
  item: IMenuItem
  cafeteriaName?: string
  selected?: boolean
  onSelect?: (item: IMenuItem) => void
}

export default function DishRow(props: IDishRowProps): React.ReactElement {
  const styles = useStyles()
  const { item } = props
  const className = `${styles.row} ${item.isSoldOut ? styles.soldOut : ""}`
  const content = (
    <>
      <FoodImage name={item.title} imageUrl={item.imageUrl} width={64} height={64} soldOut={item.isSoldOut} />
      <div className={styles.copy}>
        <div className={styles.name}>
          <VegMark item={item} />
          <Caption1 className={styles.truncate}>{item.title}</Caption1>
        </div>
        {item.description && <Caption1 className={styles.description}>{item.description}</Caption1>}
        <div className={styles.meta}>
          {item.dietaryTags.map((tag) => <DietaryBadge key={tag} tag={tag} />)}
          {item.isSpecial && <Badge appearance="filled" color="danger" size="small">Chef&apos;s special</Badge>}
          {item.isSoldOut && <Badge appearance="filled" color="subtle" size="small">Sold out</Badge>}
          {item.averageRating !== undefined && (item.ratingCount ?? 0) >= 5 && (
            <Caption1 className={styles.rating}><FaStar />{item.averageRating.toFixed(1)}</Caption1>
          )}
          {item.calories !== undefined && <Caption1>{item.calories} kcal</Caption1>}
          {props.cafeteriaName && <Caption1>{props.cafeteriaName}</Caption1>}
        </div>
      </div>
      <Caption1 className={styles.price}>₹{item.price}</Caption1>
    </>
  )

  return props.onSelect ? (
    <Button
      appearance="transparent"
      className={className}
      onClick={() => props.onSelect?.(item)}
    >
      {content}
    </Button>
  ) : (
    <div className={className}>{content}</div>
  )
}
