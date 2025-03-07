import { FC } from 'react';
import React from 'react';
import { motion, Variants } from 'framer-motion';
import './LoadingState.css';

interface LoadingStateProps {
    message?: string;
    size?: 'small' | 'medium' | 'large';
    overlay?: boolean;
}

const LoadingState: FC<LoadingStateProps> = ({
    message = 'Loading...',
    size = 'medium',
    overlay = false
}) => {
    const circleSize = {
        small: 16,
        medium: 24,
        large: 32
    }[size];

    const containerVariants: Variants = {
        animate: {
            transition: {
                staggerChildren: 0.2,
                repeat: Infinity
            }
        }
    };

    const dotVariants: Variants = {
        initial: { scale: 0.5, opacity: 0.3 },
        animate: {
            scale: 1,
            opacity: 1,
            transition: {
                duration: 0.5,
                repeat: Infinity,
                repeatType: "loop"
            }
        }
    };

    return (
        <div className={`loading-state ${overlay ? 'loading-overlay' : ''} loading-${size}`}>
            <motion.div
                className="loading-dots"
                variants={containerVariants}
                initial="initial"
                animate="animate"
            >
                {[0, 1, 2].map((i) => (
                    <motion.span
                        key={i}
                        className="loading-dot"
                        style={{ width: circleSize, height: circleSize }}
                        variants={dotVariants}
                    />
                ))}
            </motion.div>
            {message && <p className="loading-message">{message}</p>}
        </div>
    );
};

export default LoadingState;