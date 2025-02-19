// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { MotionProps } from 'framer-motion';

export const PAGE_TRANSITION_DURATION = 0.4;

export const pageTransition = {
    initial: { opacity: 0, y: 20 },
    animate: {
        opacity: 1,
        y: 0,
        transition: { duration: PAGE_TRANSITION_DURATION }
    },
    exit: {
        opacity: 0,
        y: -20,
        transition: { duration: PAGE_TRANSITION_DURATION * 0.75 }
    }
};

export const cardTransition = {
    initial: { opacity: 0, y: 10 },
    animate: (index: number) => ({
        opacity: 1,
        y: 0,
        transition: {
            duration: 0.3,
            delay: index * 0.1
        }
    }),
    exit: { opacity: 0, transition: { duration: 0.2 } }
};

export const fadeIn = {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: { duration: 0.3 } },
    exit: { opacity: 0, transition: { duration: 0.2 } }
};

export const staggerChildren = {
    animate: {
        transition: {
            staggerChildren: 0.1
        }
    }
};