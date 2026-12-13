import * as React from "react"
import { Button, Caption1, makeStyles } from "@fluentui/react-components"

import type { IMenuItem } from "../../models"
import { ccVars, ccVisualTokens } from "../../theme/tokens"
import FoodImage from "../tools/FoodImage"
import VegMark from "../tools/VegMark"

const useStyles = makeStyles({
  tile: {
    width: "172px",
    minWidth: "172px",
    padding: "6px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "stretch",
    textAlign: "left",
    borderRadius: ccVisualTokens.radiusL,
    border: `1px solid ${ccVars.line}`,
    backgroundColor: ccVars.plate,
  },
  media: { position: "relative" },
  veg: {
    position: "absolute",
    left: "7px",
    top: "7px",
    padding: "3px 5px",
    borderRadius: "7px",
    backgroundColor: ccVars.plate,
  },
  price: {
    position: "absolute",
    right: "7px",
    bottom: "7px",
    padding: "3px 8px",
    borderRadius: "8px",
    color: ccVars.white,
    backgroundColor: ccVars.ink,
    fontFamily: ccVisualTokens.fontMono,
    fontWeight: 600,
  },
  body: { padding: "8px 4px 4px", display: "flex", flexDirection: "column", gap: "2px" },
  name: { color: ccVars.text, fontWeight: 650, fontSize: "13.5px" },
  meta: { color: ccVars.muted },
})

export default function DishTile(props: {
  item: IMenuItem
  cafeteriaName: string
  servingText?: string
  onSelect: (item: IMenuItem) => void
}): React.ReactElement {
  const styles = useStyles()
  return (
    <Button appearance="transparent" className={styles.tile} onClick={() => props.onSelect(props.item)}>
      <div className={styles.media}>
        <FoodImage name={props.item.title} imageUrl={props.item.imageUrl} width="100%" height={120} soldOut={props.item.isSoldOut} />
        <span className={styles.veg}><VegMark item={props.item} /></span>
        <Caption1 className={styles.price}>₹{props.item.price}</Caption1>
      </div>
      <div className={styles.body}>
        <Caption1 className={styles.name}>{props.item.title}</Caption1>
        <Caption1 className={styles.meta}>{props.cafeteriaName}</Caption1>
        {props.servingText && <Caption1>{props.servingText}</Caption1>}
      </div>
    </Button>
  )
}
