import { FC } from 'react';
import React from 'react';
import { motion } from 'framer-motion';
import StatusBadge from './StatusBadge';
import { TaskRun } from '../types';
import './Timeline.css';

interface TimelineEvent {
    id: string;
    title: string;
    description?: string;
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
    return (
        <motion.div
            className="timeline"
            initial="initial"
            animate="animate"
            variants={timelineVariants}
        >
            {events.map((event) => (
                <motion.div
                    key={event.id}
                    className={`timeline-item status-${event.status}`}
                    variants={eventVariants}
                >
                    <div className="timeline-content">
                        <div className="timeline-header">
                            <div className="timeline-title">
                                {event.title}
                                <StatusBadge status={event.status} size="small" />
                            </div>
                            <span className="timeline-time">{event.timestamp}</span>
                        </div>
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
                </motion.div>
            ))}
        </motion.div>
    );
};

export default Timeline;