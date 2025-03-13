import { Event, SystemEvent, EventType } from "./types";

/**
 * Interface for components that can emit events.
 */
export interface EventEmitter {
  /**
   * Emits an event to all registered listeners.
   *
   * @param event The event to emit
   * @returns A promise that resolves when all listeners have processed the event
   */
  emit<T extends Event>(event: T): Promise<void>;
}

/**
 * Interface for components that can listen for events.
 */
export interface EventListener {
  /**
   * Registers a handler function for a specific event type.
   *
   * @param eventType The type of event to listen for
   * @param handler The function to call when an event of the specified type is emitted
   */
  on<T extends Event>(
    eventType: EventType,
    handler: (event: T) => Promise<void>
  ): void;

  /**
   * Removes a previously registered handler for a specific event type.
   *
   * @param eventType The type of event
   * @param handler The handler function to remove
   * @returns True if the handler was found and removed, false otherwise
   */
  off<T extends Event>(
    eventType: EventType,
    handler: (event: T) => Promise<void>
  ): boolean;
}

/**
 * Interface for the central event bus that handles routing events
 * between emitters and listeners.
 */
export interface EventBus extends EventEmitter, EventListener {
  /**
   * Gets all event types currently registered in the event bus.
   *
   * @returns Array of event types with registered handlers
   */
  getRegisteredEventTypes(): EventType[];
}
