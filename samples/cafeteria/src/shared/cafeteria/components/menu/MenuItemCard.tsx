import * as React from "react"

import type { IMenuItem } from "../../models"
import DishRow from "./DishRow"

export interface IMenuItemCardProps {
  item: IMenuItem
  onSelect?: (item: IMenuItem) => void
}

export default function MenuItemCard(props: IMenuItemCardProps): React.ReactElement {
  return <DishRow item={props.item} onSelect={props.onSelect} />
}
