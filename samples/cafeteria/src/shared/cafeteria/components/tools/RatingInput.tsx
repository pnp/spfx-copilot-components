import * as React from "react"
import { Rating, makeStyles } from "@fluentui/react-components"

const useStyles = makeStyles({
  root: {
    display: "flex",
    justifyContent: "center",
    transform: "scale(1.35)",
    transformOrigin: "center",
    marginTop: "8px",
    marginBottom: "8px",
  },
})

export interface IRatingInputProps {
  itemName: string
  value: number
  disabled?: boolean
  onChange: (value: number) => void
}

export default function RatingInput(props: IRatingInputProps): React.ReactElement {
  const styles = useStyles()
  return (
    <Rating
      className={styles.root}
      color="marigold"
      value={props.value > 0 ? props.value : undefined}
      defaultValue={props.value > 0 ? undefined : 4}
      aria-disabled={props.disabled || undefined}
      step={0.5}
      size="extra-large"
      aria-label={`Rating for ${props.itemName}`}
      itemLabel={(rating) => `${rating} star${rating === 1 ? "" : "s"}`}
      onChange={(_, data) => {
        if (!props.disabled) props.onChange(data.value)
      }}
    />
  )
}
