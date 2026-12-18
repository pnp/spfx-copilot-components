import { ModelContextPublisher, PublishState } from './publisher';

const flush = async (): Promise<void> => {
  for (let i = 0; i < 6; i++) await Promise.resolve();
};

interface Deferred {
  text: string;
  resolve: () => void;
  reject: (error: Error) => void;
}

const harness = (): { sent: string[]; calls: Deferred[]; states: PublishState[]; publisher: ModelContextPublisher } => {
  const sent: string[] = [];
  const calls: Deferred[] = [];
  const states: PublishState[] = [];
  const publisher = new ModelContextPublisher(
    (text) =>
      new Promise<void>((resolve, reject) => {
        sent.push(text);
        calls.push({ text, resolve, reject });
      }),
    (s) => states.push(s)
  );
  return { sent, calls, states, publisher };
};

describe('ModelContextPublisher', () => {
  it('sends the first summary and reports success', async () => {
    const h = harness();
    h.publisher.publish('A');
    await flush();
    h.calls[0].resolve();
    await flush();
    expect(h.sent).toEqual(['A']);
    expect(h.states).toEqual([{ status: 'sent' }]);
  });

  it('does not resend identical text, including while a send is in flight', async () => {
    const h = harness();
    h.publisher.publish('A');
    h.publisher.publish('A');
    await flush();
    h.calls[0].resolve();
    await flush();
    h.publisher.publish('A');
    await flush();
    expect(h.sent).toEqual(['A']);
  });

  it('keeps one request in flight and lets the newest summary supersede older unsent ones', async () => {
    const h = harness();
    h.publisher.publish('A');
    await flush();
    h.publisher.publish('B');
    h.publisher.publish('C');
    await flush();
    expect(h.sent).toEqual(['A']);
    h.calls[0].resolve();
    await flush();
    expect(h.sent).toEqual(['A', 'C']);
    h.calls[1].resolve();
    await flush();
    expect(h.states).toEqual([{ status: 'sent' }]);
  });

  it('ignores the outcome of a stale update that was superseded', async () => {
    const h = harness();
    h.publisher.publish('A');
    await flush();
    h.publisher.publish('B');
    h.calls[0].reject(new Error('stale failure'));
    await flush();
    expect(h.states).toEqual([]);
    expect(h.sent).toEqual(['A', 'B']);
  });

  it('reports a bridge error without throwing, then retries the failed text', async () => {
    const h = harness();
    h.publisher.publish('A');
    await flush();
    h.calls[0].reject(new Error('bridge down'));
    await flush();
    expect(h.states).toEqual([{ status: 'failed', message: 'bridge down' }]);
    h.publisher.retry();
    await flush();
    expect(h.sent).toEqual(['A', 'A']);
    h.calls[1].resolve();
    await flush();
    expect(h.states[1]).toEqual({ status: 'sent' });
  });

  it('survives a synchronous throw from the sender', async () => {
    const states: PublishState[] = [];
    const publisher = new ModelContextPublisher(() => {
      throw new Error('sync boom');
    }, (s) => states.push(s));
    publisher.publish('A');
    await flush();
    expect(states).toEqual([{ status: 'failed', message: 'sync boom' }]);
  });

  it('retry does nothing after success and nothing is sent after dispose', async () => {
    const h = harness();
    h.publisher.retry();
    h.publisher.publish('A');
    await flush();
    h.calls[0].resolve();
    await flush();
    h.publisher.retry();
    h.publisher.dispose();
    h.publisher.publish('B');
    await flush();
    expect(h.sent).toEqual(['A']);
  });
});
