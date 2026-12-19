import * as React from "react"
import { Avatar, makeStyles } from "@fluentui/react-components"

import type { IMenuItem } from "../../models"
import { ccVisualTokens } from "../../theme/tokens"

const useStyles = makeStyles({
  image: {
    display: "block",
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },
  fallback: {
    width: "100%",
    height: "100%",
    borderRadius: 0,
    fontFamily: ccVisualTokens.fontDisplay,
    fontWeight: 850,
  },
})

export interface IHeroFoodImageProps {
  item: IMenuItem
}

export default function HeroFoodImage(props: IHeroFoodImageProps): React.ReactElement {
  const styles = useStyles()
  const [failed, setFailed] = React.useState(false)
  const initials = props.item.title
    .split(/\s+/)
    .filter((word) => /^[A-Z]/.test(word))
    .slice(0, 2)
    .map((word) => word[0])
    .join("")

  if (props.item.imageUrl && !failed) {
    return (
      <img
        className={styles.image}
        src={props.item.imageUrl}
        alt={props.item.title}
        onError={() => setFailed(true)}
      />
    )
  }

  return (
    <Avatar
      className={styles.fallback}
      name={props.item.title}
      initials={initials}
      shape="square"
      color="colorful"
    />
  )
}
