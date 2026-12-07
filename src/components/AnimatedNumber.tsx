"use client";

import { useEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "framer-motion";

type Props = {
  value: number;
  className?: string;
  format?: (value: number) => string;
};

const defaultFormat = (value: number) => Math.round(value).toLocaleString("tr-TR");

// Counts smoothly from the previous value to the next one, so day changes and edits never "jump".
export function AnimatedNumber({ value, className, format = defaultFormat }: Props) {
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);

  useEffect(() => {
    if (reduceMotion) {
      fromRef.current = value;
      setDisplay(value);
      return;
    }
    const controls = animate(fromRef.current, value, {
      duration: 0.7,
      ease: "easeOut",
      onUpdate: (latest) => {
        fromRef.current = latest;
        setDisplay(latest);
      },
    });
    return () => controls.stop();
  }, [value, reduceMotion]);

  return (
    <span className={className} style={{ fontVariantNumeric: "tabular-nums" }}>
      {format(display)}
    </span>
  );
}
