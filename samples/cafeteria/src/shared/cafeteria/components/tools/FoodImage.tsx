import * as React from "react"
import { Avatar, Image, makeStyles } from "@fluentui/react-components"

import { ccVars, ccVisualTokens } from "../../theme/tokens"

const useStyles = makeStyles({
  image: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    filter: "var(--food-image-filter, none)",
  },
  fallback: {
    display: "grid",
    placeItems: "center",
    width: "100%",
    height: "100%",
    borderRadius: "inherit",
    backgroundColor: ccVars.line,
  },
  initials: {
    color: ccVars.muted,
    fontFamily: ccVisualTokens.fontDisplay,
    fontWeight: 850,
  },
  soldOut: { "--food-image-filter": "grayscale(1)" },
})

export interface IFoodImageProps {
  name: string
  imageUrl?: string
  width: number | "100%"
  height: number
  soldOut?: boolean
  overlay?: React.ReactNode
}

export default function FoodImage(props: IFoodImageProps): React.ReactElement {
  const styles = useStyles()
  const [imageFailed, setImageFailed] = React.useState(false)
  const initials = props.name
    .split(/\s+/)
    .filter((word) => /^[A-Z]/.test(word))
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
  return (
    <div
      className={props.soldOut ? styles.soldOut : undefined}
      style={{ width: props.width, height: props.height, position: "relative", overflow: "hidden", borderRadius: ccVisualTokens.radiusM, flexShrink: 0 }}
    >
      {props.imageUrl && !imageFailed ? (
        <Image
          className={styles.image}
          src={props.imageUrl}
          alt={props.name}
          fit="cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <div className={styles.fallback}>
          <Avatar name={props.name} initials={initials} shape="circular" className={styles.initials} />
        </div>
      )}
      {props.overlay}
    </div>
  )
}
