import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * The design system's pill buttons. The look lives in components.css (.btn and friends);
 * this maps a typed API onto those classes.
 *
 * - `primary` is ink on paper. Use one per view.
 * - `ghost` is every other action.
 *
 * For a link that looks like a button, put the classes on the link:
 *   <Link className={buttonVariants({ variant: "ghost" })} href="/stats">Stats</Link>
 */
const buttonVariants = cva("btn", {
  variants: {
    variant: {
      primary: "",
      ghost: "btn-ghost",
    },
    size: {
      /** 48px tall: hero and section actions. */
      default: "",
      /** 40px tall: the header. Hidden below 961px, where the nav sheet carries the action. */
      header: "btn-header",
      /** 38px tall: inside cards and tables. */
      small: "btn-small",
    },
  },
  defaultVariants: {
    variant: "primary",
    size: "default",
  },
});

function Button({
  className,
  variant,
  size,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
