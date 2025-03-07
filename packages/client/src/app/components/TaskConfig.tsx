import { FC } from 'react';
import React from 'react';
import { motion } from 'framer-motion';
import Card from './Card';
import './TaskConfig.css';

const TaskConfig: FC = () => {
    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
        >
            <Card variant="default" className="task-config">
                <div className="visual-editor-placeholder">
                    <p>Visual workflow editing is coming soon!</p>
                    <p>Please use the JSON editor to configure your workflow.</p>
                </div>
            </Card>
        </motion.div>
    );
};

export default TaskConfig;