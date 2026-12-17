import * as React from 'react';
import * as ReactDOM from 'react-dom';

import { BaseCopilotComponent } from '@microsoft/sp-copilot-component';
import type { ICopilotComponentHostContext, SPCopilotDisplayMode } from '@microsoft/sp-copilot-component';

import AgentInstructionsReview from './components/AgentInstructionsReview';
import type { IAgentInstructionsReviewProps } from './components/IAgentInstructionsReviewProps';
import type { IAgentInstructionsReviewCopilotComponentProperties } from './AgentInstructionsReviewCopilotComponentProperties';
import { reviewInstructions, type IReviewResult } from './core/reviewInstructions';

import * as strings from 'AgentInstructionsReviewCopilotComponentStrings';

/** Reviews agent instructions in the browser and renders the result as a checklist. No service is called. */
export default class AgentInstructionsReviewCopilotComponent extends BaseCopilotComponent<IAgentInstructionsReviewCopilotComponentProperties> {
  private _instructions: string = '';
  private _result: IReviewResult | undefined;

  protected async onInit(): Promise<void> {
    this._review(this.properties.instructions || '');
  }

  private _review(text: string): void {
    this._instructions = text;
    this._result = text.trim().length > 0 ? reviewInstructions(text) : undefined;
  }

  protected onHostContextChanged(diff: Partial<ICopilotComponentHostContext>): void {
    if (diff.displayMode !== undefined || diff.theme !== undefined) {
      this.render();
    }
  }

  protected render(): void {
    const props: IAgentInstructionsReviewProps = {
      agentName: this.properties.agentName || '',
      instructions: this._instructions,
      result: this._result,
      onReview: (text: string) => {
        this._review(text);
        this.render();
      },
      hostContext: this.hostContext,
      bridge: this.context.copilotBridge,
      onRequestDisplayMode: async (mode: SPCopilotDisplayMode) => {
        await this.requestDisplayModeAsync(mode);
      },
      targetDocument: this.context.domElement.ownerDocument,
      strings
    };

    ReactDOM.render(React.createElement(AgentInstructionsReview, props), this.context.domElement);
  }

  protected async onTeardown(): Promise<void> {
    ReactDOM.unmountComponentAtNode(this.context.domElement);
  }
}
