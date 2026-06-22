// Redis-backed Event Bus — works across multiple API replicas
// Fixes: P1-2.1 (EventBus was single-process, broke with 2 replicas)
import Redis from 'ioredis';
import type { DomainEvent } from '@qms/shared-types';
import { getConfig } from '../../config/index.js';

type EventHandler = (event: DomainEvent) => Promise<void>;

export class RedisEventBus {
  private publisher: Redis;
  private subscriber: Redis;
  private handlers = new Map<string, EventHandler[]>();

  constructor() {
    const config = getConfig();

    this.publisher = new Redis(config.REDIS_URL);
    this.subscriber = new Redis(config.REDIS_URL);

    this.subscriber.subscribe('qms:events');
    this.subscriber.on('message', (channel, message) => {
      if (channel === 'qms:events') {
        try {
          const event = JSON.parse(message) as DomainEvent;
          this.dispatchLocally(event);
        } catch (err) {
          console.error('[EventBus] Failed to parse event:', err);
        }
      }
    });

    this.subscriber.on('error', (err) => {
      console.error('[EventBus] Subscriber error:', err);
    });

    this.publisher.on('error', (err) => {
      console.error('[EventBus] Publisher error:', err);
    });
  }

  /**
   * Publish an event to all replicas via Redis Pub/Sub.
   * The caller is responsible for storing the event in the event store
   * (within their own transaction).
   */
  async publish(event: DomainEvent): Promise<void> {
    await this.publisher.publish('qms:events', JSON.stringify(event));
  }

  subscribe(eventType: string, handler: EventHandler): void {
    const handlers = this.handlers.get(eventType) || [];
    handlers.push(handler);
    this.handlers.set(eventType, handlers);
  }

  /**
   * Dispatch event to local handlers (called when message arrives from Redis).
   * Handles errors per-handler so one failure doesn't block others.
   */
  private async dispatchLocally(event: DomainEvent): Promise<void> {
    // Exact match handlers
    const exactHandlers = this.handlers.get(event.type) || [];

    // Wildcard match (e.g., 'document:*' matches 'document:created')
    const [prefix] = event.type.split(':');
    const wildcardHandlers = this.handlers.get(`${prefix}:*`) || [];

    const allHandlers = [...exactHandlers, ...wildcardHandlers];

    for (const handler of allHandlers) {
      try {
        await handler(event);
      } catch (err) {
        console.error(
          `[EventBus] Handler failed for ${event.type}:`,
          err instanceof Error ? err.message : err,
          { eventId: event.id, aggregateId: event.aggregateId },
        );
        // Don't crash — other handlers still need to run
      }
    }
  }
}

// Singleton — initialized lazily on first use
let _eventBus: RedisEventBus | null = null;

export function getEventBus(): RedisEventBus {
  if (!_eventBus) {
    _eventBus = new RedisEventBus();
  }
  return _eventBus;
}
