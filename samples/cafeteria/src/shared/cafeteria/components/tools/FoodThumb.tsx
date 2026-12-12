import * as React from "react"

import type { IMenuItem } from "../../models"
import FoodImage from "./FoodImage"

export interface IFoodThumbProps {
  item: IMenuItem
  size?: 46 | 48 | 56 | 64 | 72 | 96 | 120 | 144
}

export default function FoodThumb(props: IFoodThumbProps): React.ReactElement {
  return (
    <FoodImage
      name={props.item.title}
      imageUrl={props.item.imageUrl}
      width={props.size ?? 64}
      height={props.size ?? 64}
      soldOut={props.item.isSoldOut}
    />
  )
}
