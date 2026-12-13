import * as React from "react"

import type { ICafeteria } from "../../models"
import CafeteriaRow from "../tools/CafeteriaRow"

export interface ICafeteriaCardProps {
  cafeteria: ICafeteria
  onSelect: (cafeteriaId: string) => void
  walkMinutes?: number
  closest?: boolean
}

export default function CafeteriaCard(props: ICafeteriaCardProps): React.ReactElement {
  return (
    <CafeteriaRow
      cafeteria={props.cafeteria}
      walkMinutes={props.walkMinutes}
      closest={props.closest}
      onOpen={props.onSelect}
    />
  )
}
