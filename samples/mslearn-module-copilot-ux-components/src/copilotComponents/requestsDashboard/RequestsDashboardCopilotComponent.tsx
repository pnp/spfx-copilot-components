import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { BaseCopilotComponent } from '@microsoft/sp-copilot-component';

import RequestsDashboard from '../../components/RequestsDashboard/RequestsDashboard';
import { ItRequestsService } from '../../services/ItRequestsService';
import type { IRequestsDashboardCopilotComponentProperties } from './RequestsDashboardCopilotComponentProperties';

// Thin wrapper: pass the tool arguments and a data loader to the React
// dashboard, and let it ask the host for full screen.
export default class RequestsDashboardCopilotComponent extends BaseCopilotComponent<IRequestsDashboardCopilotComponentProperties> {
  private service!: ItRequestsService;
  private root: Root | undefined;

  protected async onInit(): Promise<void> {
    this.service = new ItRequestsService(this.context.spHttpClient, this.context.msGraphClientFactory);
  }

  // The host calls render() again when the display mode changes, so the
  // dashboard switches between inline and full screen on its own.
  protected render(): void {
    this.root ??= createRoot(this.context.domElement);
    this.root.render(
      <RequestsDashboard
        theme={this.hostContext.theme}
        fullscreen={this.hostContext.displayMode === 'fullscreen'}
        initialGroupBy={this.properties.groupBy ?? 'category'}
        initialPeriod={this.properties.period ?? 'last-30-days'}
        initialStatus={this.properties.status ?? 'all'}
        loadRequests={since => this.service.getRequests({ createdSince: since })}
        onRequestFullscreen={() => this.requestDisplayModeAsync('fullscreen')}
      />
    );
  }

  protected async onTeardown(): Promise<void> {
    this.root?.unmount();
    this.root = undefined;
  }
}
