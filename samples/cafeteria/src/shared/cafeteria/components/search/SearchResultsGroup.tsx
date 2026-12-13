import * as React from "react"
import { Button, makeStyles, tokens } from "@fluentui/react-components"

import type { ISearchResultGroup } from "../../models"
import DishRow from "../menu/DishRow"
import SectionHeader from "../tools/SectionHeader"

const useStyles = makeStyles({
  root: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalS,
  },
  grid: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingHorizontalM,
  },
})

export interface ISearchResultsGroupProps {
  group: ISearchResultGroup
  onViewMenu: (cafeteriaId: string) => void
}

export default function SearchResultsGroup(props: ISearchResultsGroupProps): React.ReactElement {
  const styles = useStyles()
  const { group } = props

  return (
    <section className={styles.root}>
      <SectionHeader
        label={group.cafeteria.title}
        count={group.items.length}
        action={<Button appearance="subtle" size="small" onClick={() => props.onViewMenu(group.cafeteria.id)}>View full menu</Button>}
      />
      <div className={styles.grid}>
        {group.items.map((item) => (
          <DishRow key={item.id} item={item} />
        ))}
      </div>
    </section>
  )
}
