import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { BaseCopilotComponent, createCopilotTextContent } from '@microsoft/sp-copilot-component';
import HostFrame from './HostFrame';
import type { BridgePort } from './bridge';
import { normalizeInputs } from './fields';
import { catalog, isWorkspace } from '../shared/catalog';
import { loadHubBody, type HubBody } from '../shared/HubApp';

export abstract class HubCopilotComponent extends BaseCopilotComponent<Record<string, string | number | boolean>> {
  protected abstract readonly entry: number;
  private root: Root | undefined;
  private initialBody: HubBody | undefined;
  private ready = false;
  private readonly port: BridgePort = {
    publish: value => this.context.copilotBridge.updateModelContextAsync({ content: value.content.map(c => createCopilotTextContent(c.text)), structuredContent: value.structuredContent }),
    send: text => this.context.copilotBridge.sendFollowUpMessageAsync([createCopilotTextContent(text)])
  };
  private readonly expand = async (): Promise<boolean> => (await this.requestDisplayModeAsync('fullscreen')).mode === 'fullscreen';
  protected async onInit(): Promise<void> {
    const row = catalog.find(c => c.id === this.entry)!;
    const parsed = normalizeInputs(this.entry, row.fields, this.properties || {});
    if (parsed.ok) {
      const workspace = this.entry === 30 ? parsed.inputs.landing ?? 'company' : row.workspace;
      // SPFx owns sizing in both modes. Preload the launcher landing too, for host-driven Expand.
      if (isWorkspace(workspace)) this.initialBody = await loadHubBody(workspace);
    }
    this.ready = true;
  }
  protected render(): void {
    if (!this.ready || this.isDisposed) return;
    const container = this.context.domElement;
    const row = catalog.find(c => c.id === this.entry)!;
    const parsed = normalizeInputs(this.entry, row.fields, this.properties || {});
    if (!this.root) this.root = createRoot(container);
    this.root.render(<HostFrame key={this.context.pageContext.user?.loginName} entry={this.entry} document={container.ownerDocument}
      prefix={`hub-${this.context.instanceId}-`} parsed={parsed} dark={this.hostContext.theme === 'dark'}
      displayName={this.context.pageContext.user?.displayName || 'Colleague'} mode={this.hostContext.displayMode === 'fullscreen' ? 'full' : 'inline'}
      initialBody={this.initialBody}
      port={this.port} expand={this.hostContext.availableDisplayModes?.some(m => m === 'fullscreen') ? this.expand : undefined} />);
  }
  protected async onTeardown(): Promise<void> { this.release(); }
  protected onDispose(): void { this.release(); }
  private release(): void { this.root?.unmount(); this.root = undefined; }
}
