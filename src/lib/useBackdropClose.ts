import { useRef, type MouseEvent } from "react";

/**
 * Handlers for a full-screen overlay element: `onClose` runs when a click both
 * starts and ends on the overlay itself (outside the inner box), so a text
 * selection dragged out of the box does not close it.
 *
 * Usage: `const backdrop = useBackdropClose(() => setOpen(false));`
 *        `<div className="fixed inset-0 …" {...backdrop}>`
 */
export function useBackdropClose(onClose: () => void) {
    const pressStartedOnBackdrop = useRef(false);
    return {
        onMouseDown: (event: MouseEvent<HTMLElement>) => {
            pressStartedOnBackdrop.current = event.target === event.currentTarget;
        },
        onClick: (event: MouseEvent<HTMLElement>) => {
            const onBackdrop = pressStartedOnBackdrop.current && event.target === event.currentTarget;
            pressStartedOnBackdrop.current = false;
            if (onBackdrop) onClose();
        },
    };
}
