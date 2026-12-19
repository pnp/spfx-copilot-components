import * as React from "react"
import { MessageBar, MessageBarBody, MessageBarTitle, Button } from "@fluentui/react-components"
import { FaCircleExclamation } from "react-icons/fa6"

export interface IErrorStateProps {
  title?: string
  message: string
  onRetry?: () => void
}

export default function ErrorState(props: IErrorStateProps): React.ReactElement {
  return (
    <MessageBar intent="error" icon={<FaCircleExclamation />}>
      <MessageBarBody>
        <MessageBarTitle>{props.title ?? "Something went wrong"}</MessageBarTitle>
        {props.message}
        {props.onRetry && (
          <>
            {" "}
            <Button size="small" appearance="transparent" onClick={props.onRetry}>
              Try again
            </Button>
          </>
        )}
      </MessageBarBody>
    </MessageBar>
  )
}
