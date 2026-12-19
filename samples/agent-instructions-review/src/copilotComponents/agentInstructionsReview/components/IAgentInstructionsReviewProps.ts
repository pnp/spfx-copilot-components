import type {
  ICopilotComponentHostContext,
  ISPCopilotBridge,
  SPCopilotDisplayMode
} from '@microsoft/sp-copilot-component';

import type { IReviewResult } from '../core/reviewInstructions';

/** Localized labels, keyed as in `loc/en-us.js`. */
export type IAgentInstructionsReviewStrings = IAgentInstructionsReviewCopilotComponentStrings;

export interface IAgentInstructionsReviewProps {
  /** Name of the agent, when Copilot passed one. */
  agentName: string;
  /** The text that produced `result`. */
  instructions: string;
  /** Undefined until there is text to review. */
  result: IReviewResult | undefined;
  /** Reviews new text in place, without a round trip to Copilot. */
  onReview: (text: string) => void;

  hostContext: ICopilotComponentHostContext;
  bridge: ISPCopilotBridge;
  onRequestDisplayMode: (mode: SPCopilotDisplayMode) => Promise<void>;
  /** `domElement.ownerDocument`, so Griffel writes CSS into the component's own iframe. */
  targetDocument: Document | undefined;
  strings: IAgentInstructionsReviewStrings;
}
