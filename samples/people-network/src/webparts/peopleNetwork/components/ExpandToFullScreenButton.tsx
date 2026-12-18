import * as React from "react";
import { EXPAND_TO_FULL_SCREEN_LABEL } from "../logic/expandToFullScreen";

export interface IExpandToFullScreenButtonProps {
  label?: string;
  onClick: () => void | Promise<void>;
}

export function ExpandToFullScreenButton(props: IExpandToFullScreenButtonProps): React.ReactElement {
  const label = props.label || EXPAND_TO_FULL_SCREEN_LABEL;
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={label}
      title={label}
      onClick={() => {
        const result = props.onClick();
        if (result && typeof result.then === "function") {
          result.catch(() => undefined);
        }
      }}
    >
      <ExpandGlyph />
    </button>
  );
}

function ExpandGlyph(): React.ReactElement {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" focusable="false" aria-hidden="true">
      <path
        d="M3 6.25V3h3.25M10.75 3H14v3.25M14 10.75V14h-3.25M6.25 14H3v-3.25"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
