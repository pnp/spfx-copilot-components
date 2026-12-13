import * as React from "react"
import { Caption1, makeStyles, tokens } from "@fluentui/react-components"
import { FaCircleInfo } from "react-icons/fa6"

const useStyles = makeStyles({
  root: {
    display: "flex",
    alignItems: "flex-start",
    gap: tokens.spacingHorizontalXS,
    color: tokens.colorNeutralForeground3,
  },
  icon: {
    flexShrink: 0,
    marginTop: "2px",
  },
})

export default function AllergyDisclaimer(): React.ReactElement {
  const styles = useStyles()

  return (
    <div className={styles.root}>
      <FaCircleInfo className={styles.icon} />
      <Caption1>
        Allergen information comes from the kitchen. If you have a severe allergy, always confirm
        at the counter.
      </Caption1>
    </div>
  )
}
