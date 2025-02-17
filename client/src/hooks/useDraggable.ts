import { useState, useRef, useCallback } from 'react';

interface Position {
    x: number;
    y: number;
}

interface UseDraggableOptions {
    onDragEnd?: (finalPosition: Position) => void;
    gridSize?: number;
    bounds?: {
        left: number;
        top: number;
        right: number;
        bottom: number;
    };
}

export function useDraggable(options: UseDraggableOptions = {}) {
    const [isDragging, setIsDragging] = useState(false);
    const [position, setPosition] = useState<Position>({ x: 0, y: 0 });
    const dragStart = useRef<Position | null>(null);
    const elementOffset = useRef<Position>({ x: 0, y: 0 });

    const snapToGrid = useCallback((value: number, gridSize: number = 1): number => {
        return Math.round(value / gridSize) * gridSize;
    }, []);

    const constrainPosition = useCallback((pos: Position): Position => {
        if (!options.bounds) return pos;

        return {
            x: Math.min(Math.max(pos.x, options.bounds.left), options.bounds.right),
            y: Math.min(Math.max(pos.y, options.bounds.top), options.bounds.bottom)
        };
    }, [options.bounds]);

    const handleMouseDown = useCallback((e: React.MouseEvent) => {
        const element = e.currentTarget as HTMLElement;
        const rect = element.getBoundingClientRect();

        elementOffset.current = {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };

        dragStart.current = {
            x: e.clientX - elementOffset.current.x,
            y: e.clientY - elementOffset.current.y
        };

        setIsDragging(true);
    }, []);

    const handleMouseMove = useCallback((e: MouseEvent) => {
        if (!isDragging || !dragStart.current) return;

        const newPosition = {
            x: e.clientX - elementOffset.current.x,
            y: e.clientY - elementOffset.current.y
        };

        if (options.gridSize) {
            newPosition.x = snapToGrid(newPosition.x, options.gridSize);
            newPosition.y = snapToGrid(newPosition.y, options.gridSize);
        }

        const constrainedPosition = constrainPosition(newPosition);
        setPosition(constrainedPosition);
    }, [isDragging, options.gridSize, snapToGrid, constrainPosition]);

    const handleMouseUp = useCallback(() => {
        if (isDragging) {
            setIsDragging(false);
            dragStart.current = null;
            options.onDragEnd?.(position);
        }
    }, [isDragging, position, options]);

    const dragHandlers = {
        onMouseDown: handleMouseDown,
        style: {
            transform: `translate(${position.x}px, ${position.y}px)`,
            cursor: isDragging ? 'grabbing' : 'grab',
            userSelect: 'none' as const
        }
    };

    return {
        isDragging,
        position,
        dragHandlers
    };
}