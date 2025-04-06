import React, { FC, ReactNode } from 'react';
import './PageLayout.css';
import { motion } from 'framer-motion';

interface PageLayoutProps {
    title?: string;
    subtitle?: string;
    actions?: ReactNode;
    children: ReactNode;
}

const pageVariants = {
    initial: { 
        opacity: 0, 
        y: 20 
    },
    animate: { 
        opacity: 1, 
        y: 0,
        transition: { 
            duration: 0.5, 
            ease: [0.25, 0.1, 0.25, 1.0] 
        }
    },
    exit: { 
        opacity: 0, 
        y: -20,
        transition: { 
            duration: 0.3 
        }
    }
};

const contentVariants = {
    animate: {
        transition: {
            staggerChildren: 0.08,
            delayChildren: 0.1
        }
    }
};

const itemVariants = {
    initial: { opacity: 0, y: 20 },
    animate: {
        opacity: 1,
        y: 0,
        transition: {
            duration: 0.5,
            ease: [0.25, 0.1, 0.25, 1.0]
        }
    }
};

const PageLayout: FC<PageLayoutProps> = ({
    title,
    subtitle,
    actions,
    children
}) => {
    const showHeader = title || subtitle || actions;
    
    return (
        <motion.div
            className="page-layout"
            initial="initial"
            animate="animate"
            exit="exit"
            variants={pageVariants}
        >
            {showHeader && (
                <motion.header className="page-header" variants={itemVariants}>
                    <div className="header-content">
                        {title && (
                            <motion.h1
                                className="page-title"
                                variants={itemVariants}
                            >
                                {title}
                            </motion.h1>
                        )}
                        {subtitle && (
                            <motion.p
                                className="page-subtitle"
                                variants={itemVariants}
                            >
                                {subtitle}
                            </motion.p>
                        )}
                    </div>
                    {actions && (
                        <motion.div
                            className="page-actions"
                            variants={itemVariants}
                        >
                            {actions}
                        </motion.div>
                    )}
                </motion.header>
            )}
            <motion.main
                className="page-content"
                variants={contentVariants}
            >
                {children}
            </motion.main>
        </motion.div>
    );
};

export default PageLayout;