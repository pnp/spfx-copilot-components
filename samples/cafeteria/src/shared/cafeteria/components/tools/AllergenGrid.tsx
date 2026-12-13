import * as React from "react"
import {
  Badge,
  List,
  ListItem,
  Subtitle2,
  Text,
  makeStyles,
  tokens,
} from "@fluentui/react-components"

import type { Allergen, IMenuItem } from "../../models"

const ALLERGENS: Allergen[] = [
  "Gluten",
  "Dairy",
  "TreeNuts",
  "Peanuts",
  "Egg",
  "Soy",
  "Shellfish",
  "Fish",
  "Sesame",
]

const LABELS: Record<Allergen, string> = {
  TreeNuts: "Tree nuts",
  Peanuts: "Peanuts",
  Dairy: "Milk",
  Gluten: "Gluten",
  Egg: "Egg",
  Soy: "Soy",
  Shellfish: "Shellfish",
  Fish: "Fish",
  Sesame: "Sesame",
}

const useStyles = makeStyles({
  root: { display: "flex", flexDirection: "column", gap: tokens.spacingVerticalS },
  list: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(170px, 1fr))",
    gap: tokens.spacingHorizontalS,
    listStyleType: "none",
    padding: 0,
    "@media (max-width: 440px)": { gridTemplateColumns: "1fr" },
  },
  item: {
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
    borderRadius: tokens.borderRadiusMedium,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground2,
  },
  highlighted: {
    boxShadow: `0 0 0 2px ${tokens.colorBrandStroke1}`,
  },
})

export interface IAllergenGridProps {
  item: IMenuItem
  highlightedAllergen?: Allergen
}

export default function AllergenGrid(props: IAllergenGridProps): React.ReactElement {
  const styles = useStyles()
  return (
    <div className={styles.root}>
      <Subtitle2>Allergens</Subtitle2>
      <List className={styles.list} navigationMode="items" aria-label="Allergen information">
        {ALLERGENS.map((allergen) => {
          const contains = props.item.allergens?.includes(allergen) ?? false
          const status = contains ? "Contains" : props.item.allergensConfirmed ? "Free from" : "Not listed"
          return (
            <ListItem
              key={allergen}
              value={allergen}
              className={`${styles.item} ${props.highlightedAllergen === allergen ? styles.highlighted : ""}`}
            >
              <Text>{LABELS[allergen]}</Text>
              <Badge
                appearance={contains ? "filled" : "tint"}
                color={contains ? "danger" : status === "Free from" ? "success" : "subtle"}
                size="small"
                style={{ marginLeft: "auto" }}
              >
                {status}
              </Badge>
            </ListItem>
          )
        })}
      </List>
    </div>
  )
}

export { ALLERGENS as CAFETERIA_ALLERGENS, LABELS as CAFETERIA_ALLERGEN_LABELS }
