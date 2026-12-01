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
  private readonly resize = (width: number, height: number): Promise<boolean> => this.requestSizeChangeAsync(width, height);
  protected async onInit(): Promise<void> {
    const workspace = catalog.find(c => c.id === this.entry)?.workspace;
    // Let SPFx measure the real inline card, not a temporary Suspense fallback.
    if (this.hostContext.displayMode !== 'fullscreen' && this.entry !== 30 && isWorkspace(workspace)) {
      this.initialBody = await loadHubBody(workspace);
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
      viewport={this.hostContext.containerDimensions} initialBody={this.initialBody}
      port={this.port} resize={this.resize} expand={this.hostContext.availableDisplayModes?.some(m => m === 'fullscreen') ? this.expand : undefined} />);
  }
  protected async onTeardown(): Promise<void> { this.release(); }
  protected onDispose(): void { this.release(); }
  private release(): void { this.root?.unmount(); this.root = undefined; }
}
