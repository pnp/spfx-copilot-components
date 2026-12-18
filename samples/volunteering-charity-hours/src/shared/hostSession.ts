import { Clock, systemClock } from '../domain/clock';
import { createGiveTimeService } from '../domain/createService';
import { IGiveTimeService } from '../domain/IGiveTimeService';
import { ModelContextPublisher, PublishState } from './publisher';

/**
 * What a component wrapper keeps across renders: the service, the clock and the model-context publisher.
 * A bridge failure is held as state and shown by the surface; it never throws into the host.
 */
export class HostSession {
  public readonly clock: Clock = systemClock;
  public readonly service: IGiveTimeService = createGiveTimeService();
  public publishState: PublishState = { status: 'idle' };
  private readonly _publisher: ModelContextPublisher;

  public constructor(send: (text: string) => Promise<void>, onChange: () => void) {
    this._publisher = new ModelContextPublisher(send, (state) => {
      this.publishState = state;
      onChange();
    });
  }

  public readonly publish = (text: string): void => this._publisher.publish(text);
  public readonly retry = (): void => this._publisher.retry();

  public dispose(): void {
    this._publisher.dispose();
  }
}
