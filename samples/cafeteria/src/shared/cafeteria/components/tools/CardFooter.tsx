import * as React from "react"
import { Button, Caption1, makeStyles, tokens } from "@fluentui/react-components"
import { FaExpand } from "react-icons/fa6"

import { ccVars } from "../../theme/tokens"

const useStyles = makeStyles({
  footer: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: tokens.spacingHorizontalM,
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
    backgroundColor: ccVars.glass,
    borderTop: `1px solid ${ccVars.line}`,
  },
})

export interface ICardFooterProps {
  onOpenFullView: () => void
}

export default function CardFooter(props: ICardFooterProps): React.ReactElement {
  const styles = useStyles()
  return (
    <div className={styles.footer}>
      <Caption1>Cafeteria menus · synthetic sample data</Caption1>
      <Button appearance="subtle" icon={<FaExpand />} onClick={props.onOpenFullView}>
        Open full view
      </Button>
    </div>
  )
}
