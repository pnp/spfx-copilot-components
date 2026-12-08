import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';

import { BaseCopilotComponent, createCopilotTextContent } from '@microsoft/sp-copilot-component';

import PolicyConflictBoard from './components/PolicyConflictBoard';
import type { IPolicyConflictBoardProps } from './components/IPolicyConflictBoardProps';
import type { IPolicyConflictBoardCopilotComponentProperties } from './PolicyConflictBoardCopilotComponentProperties';
import { createConflictDataService } from './services/createConflictDataService';
import type { IConflictDataService } from './services/IConflictDataService';

import * as strings from 'PolicyConflictBoardCopilotComponentStrings';

/**
 * Thin SPFx entry point. Data access lives in the data service, and React owns
 * the UI. render() runs again when the host theme or display mode changes.
 */
export default class PolicyConflictBoardCopilotComponent extends BaseCopilotComponent<IPolicyConflictBoardCopilotComponentProperties> {
  private _root: Root | undefined;
  private _dataService: IConflictDataService | undefined;

  protected onInit(): Promise<void> {
    this._dataService = createConflictDataService({
      useMock: this.properties.useMock,
      siteUrl: this.properties.siteUrl,
      libraryPath: this.properties.libraryPath,
      reportPath: this.properties.reportPath,
      fallbackSiteUrl: this.context.pageContext.web.absoluteUrl,
      spHttpClient: this.context.spHttpClient
    });
    return Promise.resolve();
  }

  protected render(): void {
    if (!this._dataService) {
      return;
    }

    const props: IPolicyConflictBoardProps = {
      dataService: this._dataService,
      severity: this.properties.severity,
      topic: this.properties.topic,
      document: this.properties.document,
      hostContext: this.hostContext,
      onRequestDisplayMode: async (mode) => {
        await this.requestDisplayModeAsync(mode);
      },
      onSendFollowUp: async (message: string) => {
        const result = await this.context.copilotBridge.sendFollowUpMessageAsync([
          createCopilotTextContent(message)
        ]);
        return result.isError !== true;
      },
      targetDocument: this.context.domElement.ownerDocument,
      strings
    };

    const host = this.context.domElement;
    host.style.display = 'block';
    host.style.minHeight = '200px';

    if (!this._root) {
      this._root = createRoot(host);
    }
    this._root.render(React.createElement(PolicyConflictBoard, props));
  }

  protected onTeardown(): Promise<void> {
    this._root?.unmount();
    this._root = undefined;
    return Promise.resolve();
  }
}
