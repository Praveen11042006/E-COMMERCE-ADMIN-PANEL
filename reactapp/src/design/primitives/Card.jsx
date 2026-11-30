import { forwardRef } from "react";
import { cn } from "../lib/cn";
import Surface from "./Surface";

/**
 * Card — a raised content block (elevation 2).
 *
 * `interactive` adds a restrained lift on hover/focus-within: a 2px rise and a
 * stronger shadow. No rotation, no perspective, and the motion is disabled for
 * users who ask for reduced motion.
 */
const Card = forwardRef(function Card(
  { as = "div", padding = "md", interactive = false, className, children, ...props },
  ref
) {
  const pad = {
    none: "",
    sm: "p-4",
    md: "p-5",
    lg: "p-6",
  }[padding] ?? "p-5";

  return (
    <Surface
      ref={ref}
      as={as}
      elevation={2}
      radius="card"
      className={cn(
        pad,
        interactive &&
          "transition-[transform,box-shadow] duration-base ease-spatial " +
            "hover:-translate-y-0.5 hover:shadow-lift " +
            "motion-reduce:transform-none motion-reduce:transition-none",
        className
      )}
      {...props}
    >
      {children}
    </Surface>
  );
});

export default Card;
