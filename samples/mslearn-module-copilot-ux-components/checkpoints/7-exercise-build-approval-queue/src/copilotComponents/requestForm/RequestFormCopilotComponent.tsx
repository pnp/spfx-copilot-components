import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { BaseCopilotComponent } from '@microsoft/sp-copilot-component';

import RequestForm from '../../components/RequestForm/RequestForm';
import type { ICurrentUser, INewItRequest } from '../../models/IItRequest';
import { ItRequestsService } from '../../services/ItRequestsService';
import { sendToChat } from '../sendToChat';
import type { IRequestFormCopilotComponentProperties } from './RequestFormCopilotComponentProperties';

// Thin wrapper: read the tool arguments, load data, render the React form,
// and turn the form's submit into a list item plus a message to Copilot.
export default class RequestFormCopilotComponent extends BaseCopilotComponent<IRequestFormCopilotComponentProperties> {
  private service!: ItRequestsService;
  private user!: ICurrentUser;
  private managerName: string = '';
  private root: Root | undefined;

  // Runs once before the first render.
  protected async onInit(): Promise<void> {
    // SPFx brokers the tokens for both clients, so there's no auth code.
    this.service = new ItRequestsService(this.context.spHttpClient, this.context.msGraphClientFactory);
    [this.user, this.managerName] = await Promise.all([
      this.service.getCurrentUser(),
      this.service.getManagerName()
    ]);
  }

  // Runs after onInit, and again when the host theme or display mode changes.
  protected render(): void {
    this.root ??= createRoot(this.context.domElement);
    this.root.render(
      <RequestForm
        theme={this.hostContext.theme}
        user={this.user}
        managerName={this.managerName}
        initialSummary={this.properties.summary}
        initialCategory={this.properties.category}
        onSubmit={this.submit}
      />
    );
  }

  private submit = async (request: INewItRequest): Promise<{ requestId: number; chatUpdated: boolean }> => {
    const requestId = await this.service.createRequest(request, this.user, this.managerName);
    const chatUpdated = await sendToChat(
      this.context.copilotBridge,
      `The user submitted IT request #${requestId}.`,
      { requestId, status: 'Pending', category: request.category, priority: request.priority, summary: request.title },
      `I submitted request #${requestId}`
    );
    return { requestId, chatUpdated };
  };

  protected async onTeardown(): Promise<void> {
    this.root?.unmount();
    this.root = undefined;
  }
}
