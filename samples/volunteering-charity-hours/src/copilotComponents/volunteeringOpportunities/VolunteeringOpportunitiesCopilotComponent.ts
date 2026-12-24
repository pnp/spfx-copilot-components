import { createRoot, type Root } from 'react-dom/client';

import { BaseCopilotComponent, createCopilotTextContent } from '@microsoft/sp-copilot-component';

import { HostSession } from '../../shared/hostSession';
import { createSurfaceElement } from '../../shared/surfaceElement';
import type { IVolunteeringOpportunitiesCopilotComponentProperties } from './VolunteeringOpportunitiesCopilotComponentProperties';

export default class VolunteeringOpportunitiesCopilotComponent extends BaseCopilotComponent<IVolunteeringOpportunitiesCopilotComponentProperties> {
  private _root: Root | undefined;
  private _session: HostSession | undefined;

  protected render(): void {
    if (!this._root) {
      this._root = createRoot(this.context.domElement);
    }
    if (!this._session) {
      this._session = new HostSession(
        (text) => this.context.copilotBridge.updateModelContextAsync({ content: [createCopilotTextContent(text)] }),
        () => this.render()
      );
    }
    this._root.render(
      createSurfaceElement({
        tool: 'find',
        properties: { ...this.properties },
        host: this.hostContext,
        targetDocument: this.context.domElement.ownerDocument,
        session: this._session,
        requestFullscreen: () => this.requestDisplayModeAsync('fullscreen'),
        requestSize: (width, height) => this.requestSizeChangeAsync(width, height)
      })
    );
  }

  protected onTeardown(reason: string | undefined): Promise<void> {
    this._session?.dispose();
    this._session = undefined;
    this._root?.unmount();
    this._root = undefined;
    return super.onTeardown(reason);
  }
}
