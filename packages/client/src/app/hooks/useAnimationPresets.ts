import { MotionProps } from 'framer-motion';

interface AnimationPresets {
    fadeIn: MotionProps;
    slideUp: MotionProps;
    slideInLeft: MotionProps;
    staggerChildren: MotionProps;
    hover: MotionProps;
}

export const useAnimationPresets = (): AnimationPresets => {
    return {
        fadeIn: {
            initial: { opacity: 0 },
            animate: {
                opacity: 1,
                transition: { duration: 0.4, ease: 'easeOut' }
            },
            exit: {
                opacity: 0,
                transition: { duration: 0.3 }
            }
        },
        slideUp: {
            initial: { opacity: 0, y: 20 },
            animate: {
                opacity: 1,
                y: 0,
                transition: { duration: 0.4, ease: 'easeOut' }
            },
            exit: {
                opacity: 0,
                y: -20,
                transition: { duration: 0.3 }
            }
        },
        slideInLeft: {
            initial: { opacity: 0, x: -20 },
            animate: {
                opacity: 1,
                x: 0,
                transition: { duration: 0.4, ease: 'easeOut' }
            },
            exit: {
                opacity: 0,
                x: 20,
                transition: { duration: 0.3 }
            }
        },
        staggerChildren: {
            animate: {
                transition: {
                    staggerChildren: 0.1,
                    delayChildren: 0.2
                }
            }
        },
        hover: {
            whileHover: {
                scale: 1.02,
                transition: { duration: 0.2 }
            },
            whileTap: {
                scale: 0.98
            }
        }
    };
};