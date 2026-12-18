import { ModelContextPublisher } from './ModelContextPublisher';
import type { IModelContextSnapshot } from './modelSnapshot';

function snap(text: string): IModelContextSnapshot {
  return { summary: text, location: 'London' };
}

function deferred(): { promise: Promise<void>; resolve: () => void; reject: (error: unknown) => void } {
  let resolveGate: () => void = () => undefined;
  let rejectGate: (error: unknown) => void = () => undefined;
  const promise: Promise<void> = new Promise<void>((resolve, reject) => {
    resolveGate = resolve;
    rejectGate = reject;
  });
  return { promise, resolve: resolveGate, reject: rejectGate };
}

const flush = (): Promise<void> => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('ModelContextPublisher', () => {
  it('publishes on load, then on each change, skipping identical repeats', async () => {
    const sent: string[] = [];
    const publisher = new ModelContextPublisher(async (model) => {
      sent.push(model.summary);
    });
    publisher.publish(snap('load'));
    await flush();
    publisher.publish(snap('load'));
    publisher.publish(snap('date changed'));
    await flush();
    publisher.publish(snap('bay selected'));
    await flush();
    expect(sent).toEqual(['load', 'date changed', 'bay selected']);
  });

  it('sends calls one at a time and only the newest waiting snapshot, so an older view cannot overwrite a newer one', async () => {
    const gate = deferred();
    const sent: string[] = [];
    let first: boolean = true;
    const publisher = new ModelContextPublisher((model) => {
      sent.push(model.summary);
      if (first) {
        first = false;
        return gate.promise;
      }
      return Promise.resolve();
    });
    publisher.publish(snap('one'));
    publisher.publish(snap('two'));
    publisher.publish(snap('three'));
    expect(sent).toEqual(['one']);
    gate.resolve();
    await flush();
    expect(sent).toEqual(['one', 'three']);
  });

  it('drops pending work on dispose', async () => {
    const gate = deferred();
    const sent: string[] = [];
    const publisher = new ModelContextPublisher((model) => {
      sent.push(model.summary);
      return gate.promise;
    });
    publisher.publish(snap('one'));
    publisher.publish(snap('two'));
    publisher.dispose();
    gate.resolve();
    await flush();
    publisher.publish(snap('three'));
    expect(sent).toEqual(['one']);
  });

  it('reports a rejection, keeps going, and retries the same state later', async () => {
    const errors: unknown[] = [];
    let calls: number = 0;
    const publisher = new ModelContextPublisher(
      async () => {
        calls += 1;
        if (calls === 1) {
          throw new Error('bridge down');
        }
      },
      (error: unknown) => errors.push(error)
    );
    publisher.publish(snap('a'));
    await flush();
    expect(errors).toHaveLength(1);
    expect(publisher.lastError).toBeInstanceOf(Error);
    publisher.publish(snap('a'));
    await flush();
    expect(calls).toBe(2);
    expect(publisher.lastError).toBeUndefined();
  });

  it('survives a bridge that throws synchronously', async () => {
    const publisher = new ModelContextPublisher(() => {
      throw new Error('no bridge');
    });
    expect(() => publisher.publish(snap('a'))).not.toThrow();
    await flush();
    expect(publisher.lastError).toBeInstanceOf(Error);
  });
});
