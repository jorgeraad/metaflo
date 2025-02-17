import { useState, useEffect, useRef, useCallback } from 'react';

interface UseVirtualListOptions {
    itemHeight: number;
    overscan?: number;
    containerHeight?: number;
}

interface VirtualItem<T> {
    index: number;
    data: T;
    style: {
        position: 'absolute';
        top: number;
        left: 0;
        width: '100%';
        height: number;
    };
}

export function useVirtualList<T>(
    items: T[],
    options: UseVirtualListOptions
) {
    const {
        itemHeight,
        overscan = 3,
        containerHeight = typeof window !== 'undefined' ? window.innerHeight : 800
    } = options;

    const [scrollTop, setScrollTop] = useState(0);
    const containerRef = useRef<HTMLDivElement>(null);

    const totalHeight = items.length * itemHeight;
    const visibleItems = Math.ceil(containerHeight / itemHeight);
    const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
    const endIndex = Math.min(
        items.length,
        Math.ceil((scrollTop + containerHeight) / itemHeight) + overscan
    );

    const virtualItems: VirtualItem<T>[] = [];
    for (let i = startIndex; i < endIndex; i++) {
        virtualItems.push({
            index: i,
            data: items[i],
            style: {
                position: 'absolute',
                top: i * itemHeight,
                left: 0,
                width: '100%',
                height: itemHeight
            }
        });
    }

    const handleScroll = useCallback((event: Event) => {
        const target = event.target as HTMLDivElement;
        setScrollTop(target.scrollTop);
    }, []);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        container.addEventListener('scroll', handleScroll);
        return () => container.removeEventListener('scroll', handleScroll);
    }, [handleScroll]);

    return {
        containerRef,
        virtualItems,
        totalHeight,
        containerStyle: {
            height: containerHeight,
            overflow: 'auto',
            position: 'relative' as const
        }
    };
}