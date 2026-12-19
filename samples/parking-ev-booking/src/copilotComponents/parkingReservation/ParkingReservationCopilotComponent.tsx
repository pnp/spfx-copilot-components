import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { BaseCopilotComponent, createCopilotTextContent } from '@microsoft/sp-copilot-component';

import AvailabilityApp from '../../shared/components/AvailabilityApp';
import type { IModelContextSnapshot } from '../../shared/bridge/modelSnapshot';
import { normalizeReservationProperties, type INormalizationResult } from '../../shared/intents/normalizers';
import { resolveCurrentUser } from '../../shared/services/parkingServiceFactory';
import type { IParkingReservationCopilotComponentProperties } from './ParkingReservationCopilotComponentProperties';

export default class ParkingReservationCopilotComponent extends BaseCopilotComponent<IParkingReservationCopilotComponentProperties> {
  private _root: Root | undefined;
  private _signature: string | undefined;
  private _invocation: number = 0;

  protected render(): void {
    const result: INormalizationResult<IParkingReservationCopilotComponentProperties> = normalizeReservationProperties(this.properties);
    // Prompt values only prefill. A new tool call with different values starts a fresh draft; host re-renders keep it.
    const signature: string = `reserve:${JSON.stringify(result.properties)}`;
    if (signature !== this._signature) {
      this._signature = signature;
      this._invocation += 1;
    }
    const canExpand: boolean = this.hostContext.displayMode !== 'fullscreen' && (this.hostContext.availableDisplayModes || []).indexOf('fullscreen') >= 0;
    if (!this._root) {
      this._root = createRoot(this.context.domElement);
    }
    this._root.render(
      React.createElement(AvailabilityApp, {
        key: this._invocation,
        intent: 'reserve',
        signature,
        properties: {},
        reservation: result.properties,
        user: resolveCurrentUser(this.context),
        theme: this.hostContext.theme,
        targetDocument: this.context.domElement.ownerDocument,
        displayMode: this.hostContext.displayMode,
        onRequestFullscreen: canExpand ? this._handleRequestFullscreen : undefined,
        onUpdateModelContext: this._updateModelContext,
        onSendFollowUp: this._sendFollowUp
      })
    );
  }

  private _updateModelContext = async (snapshot: IModelContextSnapshot): Promise<void> => {
    await this.context.copilotBridge.updateModelContextAsync({
      content: [createCopilotTextContent(snapshot.summary)],
      structuredContent: snapshot
    });
  };

  private _sendFollowUp = async (text: string): Promise<void> => {
    await this.context.copilotBridge.sendFollowUpMessageAsync([createCopilotTextContent(text)]);
  };

  private _handleRequestFullscreen = (): void => {
    this.requestDisplayModeAsync('fullscreen').catch(() => {
      /* Host declined; the inline view stays. */
    });
  };

  protected onTeardown(reason: string | undefined): Promise<void> {
    this._root?.unmount();
    this._root = undefined;
    return super.onTeardown(reason);
  }
}
