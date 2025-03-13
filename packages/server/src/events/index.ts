// Export all event types
export * from "./types";

// Export interfaces
export * from "./interfaces";

// Export the memory event bus implementation
export { MemoryEventBus } from "./memory_event_bus";

// Export the event factory
export { EventFactory } from "./event_factory";

// Create and export a singleton instance of the MemoryEventBus
import { MemoryEventBus } from "./memory_event_bus";

/**
 * Singleton instance of the MemoryEventBus for use throughout the application.
 *
 * This allows components to share the same event bus instance without having to
 * pass it around explicitly. For testing, create a separate instance instead
 * of using this one.
 */
export const eventBus = new MemoryEventBus();
