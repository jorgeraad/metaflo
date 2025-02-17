import { useEffect, useCallback } from 'react';

type KeyCommand = string | string[];
type Handler = (e: KeyboardEvent) => void;

interface ShortcutMap {
    [key: string]: Handler;
}

interface UseKeyboardShortcutsOptions {
    disabled?: boolean;
    preventDefault?: boolean;
}

export function useKeyboardShortcuts(
    shortcuts: ShortcutMap,
    options: UseKeyboardShortcutsOptions = {}
) {
    const { disabled = false, preventDefault = true } = options;

    const handleKeyDown = useCallback((event: KeyboardEvent) => {
        if (disabled) return;

        const keyString = [
            event.ctrlKey ? 'Ctrl' : '',
            event.shiftKey ? 'Shift' : '',
            event.altKey ? 'Alt' : '',
            event.key.toLowerCase()
        ]
            .filter(Boolean)
            .join('+');

        for (const [command, handler] of Object.entries(shortcuts)) {
            const commands = Array.isArray(command) ? command : [command];
            if (commands.includes(keyString)) {
                if (preventDefault) {
                    event.preventDefault();
                }
                handler(event);
                break;
            }
        }
    }, [shortcuts, disabled, preventDefault]);

    useEffect(() => {
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleKeyDown]);

    return {
        isEnabled: !disabled
    };
}