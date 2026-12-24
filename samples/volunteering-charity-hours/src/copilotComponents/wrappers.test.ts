const mockBaseTeardown = jest.fn<Promise<void>, [string | undefined]>(() => Promise.resolve());
const mockUpdateModelContext = jest.fn<Promise<void>, [unknown]>(() => Promise.resolve());
const mockRequestDisplayMode = jest.fn<Promise<{ mode: string }>, [string]>(() => Promise.resolve({ mode: 'fullscreen' }));

jest.mock('react-dom/client', () => ({ createRoot: jest.fn() }));
jest.mock('@microsoft/sp-copilot-component', () => ({
  createCopilotTextContent: (text: string) => ({ type: 'text', text }),
  BaseCopilotComponent: class {
    public context = {
      domElement: document.createElement('div'),
      copilotBridge: { updateModelContextAsync: mockUpdateModelContext }
    };
    public properties: Record<string, unknown> = { cause: 'food' };
    public hostContext: { displayMode: string; availableDisplayModes: string[]; theme: string } = {
      displayMode: 'inline',
      availableDisplayModes: ['inline', 'fullscreen'],
      theme: 'dark'
    };
    protected requestDisplayModeAsync(mode: string): Promise<{ mode: string }> {
      return mockRequestDisplayMode(mode);
    }
    protected onTeardown(reason: string | undefined): Promise<void> {
      return mockBaseTeardown(reason);
    }
  }
}));

import { createRoot } from 'react-dom/client';

import VolunteeringOpportunitiesCopilotComponent from './volunteeringOpportunities/VolunteeringOpportunitiesCopilotComponent';
import MyVolunteeringCopilotComponent from './myVolunteering/MyVolunteeringCopilotComponent';
import LogVolunteeringHoursCopilotComponent from './logVolunteeringHours/LogVolunteeringHoursCopilotComponent';

interface IHostContext {
  displayMode: string;
  availableDisplayModes: string[];
  theme: string;
}

interface ITestHost {
  setHostContext(patch: Partial<IHostContext>): void;
  renderForTest(): void;
  teardownForTest(): Promise<void>;
}

class FindHost extends VolunteeringOpportunitiesCopilotComponent implements ITestHost {
  public setHostContext(patch: Partial<IHostContext>): void { Object.assign(this.hostContext, patch); }
  public renderForTest(): void { this.render(); }
  public teardownForTest(): Promise<void> { return this.onTeardown('test'); }
}
class ShowHost extends MyVolunteeringCopilotComponent implements ITestHost {
  public setHostContext(patch: Partial<IHostContext>): void { Object.assign(this.hostContext, patch); }
  public renderForTest(): void { this.render(); }
  public teardownForTest(): Promise<void> { return this.onTeardown('test'); }
}
class LogHost extends LogVolunteeringHoursCopilotComponent implements ITestHost {
  public setHostContext(patch: Partial<IHostContext>): void { Object.assign(this.hostContext, patch); }
  public renderForTest(): void { this.render(); }
  public teardownForTest(): Promise<void> { return this.onTeardown('test'); }
}

const mockCreateRoot = jest.mocked(createRoot);

interface ISurfaceProps {
  tool: string;
  theme: string;
  displayMode: string;
  properties: Record<string, unknown>;
  onRequestFullscreen?: () => Promise<boolean>;
  publish: (text: string) => void;
  publishState: { status: string; message?: string };
}

const lastProps = (root: { render: jest.Mock }): ISurfaceProps => {
  const calls = root.render.mock.calls;
  return calls[calls.length - 1][0].props as ISurfaceProps;
};

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe.each<[string, new () => ITestHost, string]>([
  ['FindVolunteeringOpportunities', FindHost, 'find'],
  ['ShowMyVolunteering', ShowHost, 'show'],
  ['LogVolunteeringHours', LogHost, 'log']
])('%s wrapper lifecycle', (_tool, Host, expectedTool) => {
  beforeEach(() => {
    mockCreateRoot.mockReset();
    mockBaseTeardown.mockClear();
    mockUpdateModelContext.mockClear();
    mockRequestDisplayMode.mockClear();
  });

  test('reuses one root and passes the tool, theme and raw arguments to the surface', () => {
    const root = { render: jest.fn(), unmount: jest.fn() };
    mockCreateRoot.mockReturnValue(root);
    const host = new Host();
    host.renderForTest();
    host.renderForTest();
    expect(mockCreateRoot).toHaveBeenCalledTimes(1);
    expect(root.render).toHaveBeenCalledTimes(2);
    const props = lastProps(root);
    expect(props.tool).toBe(expectedTool);
    expect(props.theme).toBe('dark');
    expect(props.properties).toEqual({ cause: 'food' });
    expect(props.displayMode).toBe('inline');
  });

  test('offers fullscreen only when the host advertised it and it is not already fullscreen', async () => {
    const root = { render: jest.fn(), unmount: jest.fn() };
    mockCreateRoot.mockReturnValue(root);
    const host = new Host();
    host.renderForTest();
    const offered = lastProps(root).onRequestFullscreen;
    expect(typeof offered).toBe('function');
    await expect(offered?.()).resolves.toBe(true);
    expect(mockRequestDisplayMode).toHaveBeenCalledWith('fullscreen');

    mockRequestDisplayMode.mockResolvedValueOnce({ mode: 'inline' });
    await expect(offered?.()).resolves.toBe(false);

    host.setHostContext({ availableDisplayModes: ['inline'] });
    host.renderForTest();
    expect(lastProps(root).onRequestFullscreen).toBeUndefined();

    host.setHostContext({ availableDisplayModes: ['inline', 'fullscreen'], displayMode: 'fullscreen' });
    host.renderForTest();
    expect(lastProps(root).displayMode).toBe('fullscreen');
    expect(lastProps(root).onRequestFullscreen).toBeUndefined();
  });

  test('publishes model context through the bridge as plain text and reports a bridge failure as state', async () => {
    const root = { render: jest.fn(), unmount: jest.fn() };
    mockCreateRoot.mockReturnValue(root);
    const host = new Host();
    host.renderForTest();
    const props = lastProps(root);
    props.publish('summary one');
    await flush();
    expect(mockUpdateModelContext).toHaveBeenCalledWith({ content: [{ type: 'text', text: 'summary one' }] });

    mockUpdateModelContext.mockRejectedValueOnce(new Error('bridge down'));
    props.publish('summary two');
    await flush();
    expect(lastProps(root).publishState).toEqual({ status: 'failed', message: 'bridge down' });
  });

  test('unmounts before base cleanup and creates a new root afterwards', async () => {
    const order: string[] = [];
    mockCreateRoot.mockReturnValue({
      render: jest.fn(),
      unmount: jest.fn(() => {
        order.push('unmount');
      })
    });
    mockBaseTeardown.mockImplementationOnce(() => {
      order.push('base');
      return Promise.resolve();
    });
    const host = new Host();
    host.renderForTest();
    await host.teardownForTest();
    expect(order).toEqual(['unmount', 'base']);
    host.renderForTest();
    expect(mockCreateRoot).toHaveBeenCalledTimes(2);
  });

  test('supports teardown before the first render', async () => {
    await new Host().teardownForTest();
    expect(mockCreateRoot).not.toHaveBeenCalled();
    expect(mockBaseTeardown).toHaveBeenCalledWith('test');
  });
});
