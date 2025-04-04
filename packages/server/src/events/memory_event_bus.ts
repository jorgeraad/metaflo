import { Event, EventType } from "./types";
import { EventBus } from "./interfaces";
import logger from "../lib/logger";

// Create a default logger for the event bus
const eventBusLogger = logger.child({ component: "EventBus" });

type EventHandler<T extends Event> = (event: T) => Promise<void>;

/**
 * In-memory implementation of the event bus.
 *
 * This implementation is suitable for local development and testing.
 * Events are processed synchronously within the same process.
 */
export class MemoryEventBus implements EventBus {
  private listeners: Map<EventType, Array<EventHandler<any>>> = new Map();
  private logger: (message: string) => void;

  /**
   * Creates a new MemoryEventBus instance.
   *
   * @param logger Optional logging function to use for event logging
   */
  constructor(
    logger: (message: string) => void = (message: string) => {
      eventBusLogger.info(message);
    }
  ) {
    this.logger = logger;
  }

  /**
   * Emits an event to all registered listeners.
   *
   * @param event The event to emit
   * @returns A promise that resolves when all listeners have processed the event
   */
  async emit<T extends Event>(event: T): Promise<void> {
    this.logger(`[EventBus] Emitting event: ${event.type} (${event.id})`);

    const handlers = this.listeners.get(event.type) || [];

    if (handlers.length === 0) {
      this.logger(
        `[EventBus] No handlers registered for event type: ${event.type}`
      );
    }

    try {
      await Promise.all(
        handlers.map((handler) =>
          handler(event).catch((error) => {
            this.logger(`[EventBus] Error in event handler: ${error}`);
            // We don't rethrow here to prevent one handler failure from affecting others
          })
        )
      );

      this.logger(
        `[EventBus] Successfully processed event: ${event.type} (${event.id})`
      );
    } catch (error) {
      this.logger(`[EventBus] Unexpected error processing event: ${error}`);
      throw error;
    }
  }

  /**
   * Registers a handler function for a specific event type.
   *
   * @param eventType The type of event to listen for
   * @param handler The function to call when an event of the specified type is emitted
   */
  on<T extends Event>(eventType: EventType, handler: EventHandler<T>): void {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, []);
    }

    this.listeners.get(eventType)!.push(handler);
    this.logger(`[EventBus] Registered handler for event type: ${eventType}`);
  }

  /**
   * Removes a previously registered handler for a specific event type.
   *
   * @param eventType The type of event
   * @param handler The handler function to remove
   * @returns True if the handler was found and removed, false otherwise
   */
  off<T extends Event>(
    eventType: EventType,
    handler: EventHandler<T>
  ): boolean {
    if (!this.listeners.has(eventType)) {
      return false;
    }

    const handlers = this.listeners.get(eventType)!;
    const initialLength = handlers.length;

    // Find and remove the handler
    const index = handlers.indexOf(handler);
    if (index !== -1) {
      handlers.splice(index, 1);
      this.logger(`[EventBus] Removed handler for event type: ${eventType}`);

      // Clean up empty arrays
      if (handlers.length === 0) {
        this.listeners.delete(eventType);
      }

      return true;
    }

    return false;
  }

  /**
   * Gets all event types currently registered in the event bus.
   *
   * @returns Array of event types with registered handlers
   */
  getRegisteredEventTypes(): EventType[] {
    return Array.from(this.listeners.keys());
  }
}
