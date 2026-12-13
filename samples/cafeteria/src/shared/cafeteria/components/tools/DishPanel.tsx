import * as React from "react"
import {
  Skeleton,
  SkeletonItem,
  makeStyles,
  tokens,
} from "@fluentui/react-components"

import { useDataQuery } from "../../hooks/useDataQuery"
import { getDataService } from "../../services"
import { getMealServiceStatus } from "../../services/servingWindows"
import { ccVars, ccVisualTokens } from "../../theme/tokens"
import DishRow from "../menu/DishRow"
import SectionHeader from "./SectionHeader"

const useStyles = makeStyles({
  root: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalM,
    height: "100%",
    overflowY: "auto",
    padding: "14px",
    borderRadius: 0,
    backgroundColor: ccVars.glass,
  },
  stack: { display: "flex", flexDirection: "column", gap: "8px" },
  skeleton: { height: "96px", borderRadius: ccVisualTokens.radiusM },
})

export interface IDishPanelProps {
  onOpenMenu: (cafeteriaId: string) => void
}

export default function DishPanel(props: IDishPanelProps): React.ReactElement {
  const styles = useStyles()
  const specials = useDataQuery(() => getDataService().getTodaysSpecials({}), [])
  const servingNow = specials.data?.filter(
    ({ cafeteria, item }) => getMealServiceStatus(cafeteria, item.mealPeriod) === "current",
  )

  return (
    <aside className={styles.root} aria-label="Also serving now">
      <SectionHeader label="Also serving now" count={servingNow?.length} />
      {specials.loading && (
        <Skeleton aria-label="Loading dishes">
          {[0, 1, 2].map((value) => <SkeletonItem key={value} className={styles.skeleton} />)}
        </Skeleton>
      )}
      <div className={styles.stack}>
        {servingNow?.slice(0, 4).map(({ cafeteria, item }) => (
          <DishRow
            key={item.id}
            item={item}
            cafeteriaName={cafeteria.title}
            onSelect={() => props.onOpenMenu(cafeteria.id)}
          />
        ))}
      </div>
    </aside>
  )
}
