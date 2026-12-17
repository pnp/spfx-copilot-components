import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { BaseCopilotComponent } from '@microsoft/sp-copilot-component';

import ApprovalQueue from '../../components/ApprovalQueue/ApprovalQueue';
import { APPROVERS } from '../../config';
import type { ICurrentUser, IItRequest, Status } from '../../models/IItRequest';
import { ItRequestsService } from '../../services/ItRequestsService';
import { sendToChat } from '../sendToChat';
import type { IApprovalQueueCopilotComponentProperties } from './ApprovalQueueCopilotComponentProperties';

// Thin wrapper: load the requests, check for an approver, render the React
// queue, and turn Approve or Decline into a list update plus a chat message.
export default class ApprovalQueueCopilotComponent extends BaseCopilotComponent<IApprovalQueueCopilotComponentProperties> {
  private service!: ItRequestsService;
  private user!: ICurrentUser;
  private canApprove: boolean = false;
  private requests: IItRequest[] = [];
  private root: Root | undefined;

  protected async onInit(): Promise<void> {
    this.service = new ItRequestsService(this.context.spHttpClient, this.context.msGraphClientFactory);
    this.user = await this.service.getCurrentUser();
    // Approvers are the people listed in src/config.ts.
    this.canApprove = APPROVERS.some(email => email.toLowerCase() === this.user.mail.toLowerCase());
    await this.loadRequests();
  }

  // `mine: true` limits the queue to requests the signed-in user raised.
  private async loadRequests(): Promise<void> {
    this.requests = await this.service.getRequests({
      requesterId: this.properties.mine ? this.user.id : undefined
    });
  }

  protected render(): void {
    this.root ??= createRoot(this.context.domElement);
    this.root.render(
      <ApprovalQueue
        theme={this.hostContext.theme}
        requests={this.requests}
        initialStatus={this.properties.status ?? 'Pending'}
        canApprove={this.canApprove}
        onDecide={this.decide}
      />
    );
  }

  private decide = async (id: number, status: Status, comment: string): Promise<boolean> => {
    await this.service.decideRequest(id, status, comment, this.user.displayName);
    await this.loadRequests();
    this.render(); // refresh the rows and tab counts

    const verb = status === 'Approved' ? 'approved' : 'declined';
    return sendToChat(
      this.context.copilotBridge,
      `The user ${verb} IT request #${id}.`,
      { requestId: id, status, decidedBy: this.user.displayName },
      `I ${verb} request #${id}`
    );
  };

  protected async onTeardown(): Promise<void> {
    this.root?.unmount();
    this.root = undefined;
  }
}
