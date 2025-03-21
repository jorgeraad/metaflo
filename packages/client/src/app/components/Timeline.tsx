import { FC, useState } from 'react';
import React from 'react';
import { motion } from 'framer-motion';
import StatusBadge from './StatusBadge';
import { TaskRun } from '../types';
import './Timeline.css';

interface TimelineEvent {
    id: string;
    title: string;
    description?: string | React.ReactNode;
    timestamp: string;
    status: TaskRun['status'];
    details?: React.ReactNode;
}

interface TimelineProps {
    events: TimelineEvent[];
}

const timelineVariants = {
    animate: {
        transition: {
            staggerChildren: 0.1
        }
    }
};

const eventVariants = {
    initial: {
        opacity: 0,
        x: -20
    },
    animate: {
        opacity: 1,
        x: 0,
        transition: {
            duration: 0.4,
            ease: 'easeOut'
        }
    }
};

const Timeline: FC<TimelineProps> = ({ events }) => {
    // State to track which timeline items are expanded, initialize all as collapsed
    const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>(() => {
        // Create an object with all events set to collapsed (false)
        const initialState: Record<string, boolean> = {};
        events.forEach(event => {
            initialState[event.id] = false;
        });
        return initialState;
    });

    // Toggle the expanded state of a timeline item
    const toggleItemExpansion = (id: string) => {
        setExpandedItems(prev => ({
            ...prev,
            [id]: !prev[id]
        }));
    };

    return (
        <motion.div
            className="timeline"
            initial="initial"
            animate="animate"
            variants={timelineVariants}
        >
            {events.map((event) => {
                const isExpanded = expandedItems[event.id] === true; // Only expanded if explicitly set to true
                const hasExpandableContent = !!event.description || !!event.details;

                return (
                <motion.div
                    key={event.id}
                    className={`timeline-item status-${event.status} ${hasExpandableContent ? 'is-expandable' : ''}`}
                    variants={eventVariants}
                >
                    <div 
                        className={`timeline-content ${isExpanded ? 'is-expanded' : 'is-collapsed'}`}
                        onClick={hasExpandableContent ? () => toggleItemExpansion(event.id) : undefined}
                    >
                        <div className="timeline-header">
                            <div className="timeline-title">
                                {event.title}
                                <StatusBadge status={event.status} size="small" />
                            </div>
                            <div className="timeline-controls">
                                <span className="timeline-time">{event.timestamp}</span>
                                {hasExpandableContent && (
                                    <button 
                                        className="expand-collapse-btn"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            toggleItemExpansion(event.id);
                                        }}
                                        aria-label={isExpanded ? "Collapse" : "Expand"}
                                    />
                                )}
                            </div>
                        </div>
                        {isExpanded && (
                            <div className="timeline-details-container">
                                {event.description && (
                                    <div className="timeline-body">
                                        {event.description}
                                    </div>
                                )}
                                {event.details && (
                                    <div className="timeline-details">
                                        {event.details}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </motion.div>
                );
            })}
        </motion.div>
    );
};

export default Timeline;