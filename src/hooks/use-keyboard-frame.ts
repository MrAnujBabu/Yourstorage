import { useEffect, useState } from "react";

export type KeyboardFrame = { top: number; maxHeight: number };

/**
 * Keeps a centred dialog inside the part of the screen the on-screen keyboard leaves visible.
 * Mobile browsers shrink only the visual viewport, so `dvh` and `top: 50%` stay behind the keyboard.
 */
export function useKeyboardFrame(active: boolean): KeyboardFrame | null {
  const [frame, setFrame] = useState<KeyboardFrame | null>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!active || !viewport) {
      setFrame(null);
      return;
    }
    const fit = () => {
      // Pinch-zoom also shrinks the visual viewport; leave the dialog alone then.
      if (viewport.scale > 1.01) return setFrame(null);
      setFrame({
        top: viewport.offsetTop + viewport.height / 2,
        maxHeight: Math.max(viewport.height - 16, 160),
      });
    };
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
    };
  }, [active]);
  return frame;
}
