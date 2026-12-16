jest.mock('./RequestsDashboard/BarChart', () => ({ __esModule: true, default: () => null }));

import * as React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';

import type { IItRequest } from '../models/IItRequest';
import ApprovalQueue from './ApprovalQueue/ApprovalQueue';
import RequestForm from './RequestForm/RequestForm';
import RequestsDashboard from './RequestsDashboard/RequestsDashboard';

describe('request failure feedback', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeAll(() => {
    Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true });
    Object.defineProperty(window, 'ResizeObserver', {
      configurable: true,
      value: jest.fn(() => ({ observe: jest.fn(), unobserve: jest.fn(), disconnect: jest.fn() }))
    });
  });

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  it('keeps the form editable and shows an error when saving fails', async () => {
    const onSubmit = jest.fn().mockRejectedValue(new Error('Forbidden'));
    await act(async () => {
      root.render(<RequestForm user={{ id: '1', displayName: 'Test', mail: 'test@example.com', department: '' }}
        managerName="" initialSummary="Replace laptop" onSubmit={onSubmit} />);
    });
    await act(async () => {
      container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Could not save your request');
    expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);
    expect(container.textContent).not.toContain('submitted');
  });

  it('reenables queue actions and shows an error when a decision fails', async () => {
    const request: IItRequest = {
      id: 7, title: 'Replace laptop', category: 'Hardware', priority: 'Normal', status: 'Pending',
      description: '', requesterId: '1', requesterName: 'Test', department: '', deviceOrApp: '',
      approverComment: '', decidedBy: '', created: new Date().toISOString()
    };
    const onDecide = jest.fn().mockRejectedValue(new Error('Forbidden'));
    await act(async () => {
      root.render(<ApprovalQueue requests={[request]} initialStatus="Pending" canApprove onDecide={onDecide} />);
    });
    await act(async () => {
      container.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
    });
    const approve = Array.from(container.querySelectorAll('button')).find(button => button.textContent === 'Approve')!;
    await act(async () => approve.click());
    expect(container.textContent).toContain('Could not save or refresh the request');
    expect(approve.disabled).toBe(false);
    expect(container.textContent).not.toContain("Saved, but Copilot");
  });

  it('does not present a failed dashboard load as zero requests', async () => {
    const loadRequests = jest.fn().mockRejectedValue(new Error('Forbidden'));
    await act(async () => {
      root.render(<RequestsDashboard fullscreen={false} initialGroupBy="category" initialPeriod="last-30-days"
        initialStatus="all" loadRequests={loadRequests} onRequestFullscreen={() => undefined} />);
    });
    expect(container.textContent).toContain('Could not load requests');
    expect(container.textContent).not.toContain('Counted in the component');
  });
});
