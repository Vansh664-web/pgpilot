"use client";

import * as React from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

// Kanban Glass Button.
// default / primary ARE the DS's signature control material: a solid indigo pill
// (the board's accent) with a thin top specular highlight and a soft lift, so it
// reads like a card that wants to be dragged. The filled controls
// (checkbox / switch / radio / slider) mirror this exact material, scaled down.
// `secondary` is the dark-slate CTA seen on the board ("Add New Task").

const buttonVariants = cva(
  [
    "relative inline-flex items-center justify-center gap-2 whitespace-nowrap",
    "text-sm font-medium",
    "rounded-[var(--radius-md)] transition-[background,box-shadow,transform] duration-fast ease-out",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-50 aria-disabled:opacity-50",
    "active:scale-[0.98]",
  ].join(" "),
  {
    variants: {
      variant: {
        // Signature indigo pill — specular top rim + soft lift
        default:
          "bg-primary text-primary-foreground " +
          "shadow-[var(--shadow-primary-inset)] " +
          "hover:bg-[color-mix(in_oklch,var(--primary)_88%,oklch(0_0_none)_12%)]",
        primary:
          "bg-primary text-primary-foreground " +
          "shadow-[var(--shadow-primary-inset)] " +
          "hover:bg-[color-mix(in_oklch,var(--primary)_88%,oklch(0_0_none)_12%)]",
        // Dark-slate CTA pill (the board's "Add New Task" button)
        secondary:
          "bg-[oklch(0.30_0.018_262)] text-[oklch(0.99_0.003_250)] " +
          "shadow-[inset_0_0.0625rem_0_oklch(1_0_0/0.12),var(--shadow-sm)] " +
          "hover:bg-[oklch(0.26_0.018_262)]",
        // Outline — white card on the board, hairline border
        outline:
          "border border-border bg-card text-foreground " +
          "shadow-[var(--shadow-xs)] hover:border-[color:oklch(0_0_0/0.14)] hover:shadow-[var(--shadow-sm)]",
        // Ghost — flat, surface hover
        ghost: "text-foreground hover:bg-[oklch(0_0_0/0.05)]",
        // Destructive — same lift material as primary, rim derived from --destructive
        destructive:
          "bg-destructive text-destructive-foreground " +
          "shadow-[inset_0_0.0625rem_0_oklch(1_0_0/0.28),0_0.125rem_0.3125rem_oklch(0.5_0.18_25/0.30)] " +
          "hover:bg-[color-mix(in_oklch,var(--destructive)_90%,oklch(0_0_none)_10%)]",
        // Link — indigo accent
        link: "text-primary underline-offset-4 hover:underline rounded-none",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-9 px-4 text-xs",
        lg: "h-12 px-7 text-base",
        icon: "h-10 w-10",
        "icon-sm": "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends Omit<ButtonPrimitive.Props, "className">,
    VariantProps<typeof buttonVariants> {
  className?: string;
  asChild?: boolean
}

/** Whether a style prop is Base UI's callback form, which reads the button state. */
function isStyleCallback(
  style: ButtonPrimitive.Props["style"]
): style is (state: ButtonPrimitive.State) => React.CSSProperties | undefined {
  return typeof style === "function";
}

/** The props of a link child that the slot reads or replaces. */
type LinkChildProps = {
  href?: string;
  tabIndex?: number;
  "aria-disabled"?: boolean;
  onClick?: React.MouseEventHandler;
  onClickCapture?: React.MouseEventHandler;
  onAuxClickCapture?: React.MouseEventHandler;
};

/** Whether an `asChild` child is a link: an element with a defined `href`. An anchor without one is not. */
function isLinkElement(
  element: React.ReactElement
): element is React.ReactElement<LinkChildProps> {
  const props: unknown = element.props;
  return typeof props === "object" && props !== null && "href" in props && props.href !== undefined;
}

/** Whether an element type is a plain tag such as "div", not a component. */
function isPlainTag(type: React.ReactElement["type"]): type is string {
  return typeof type === "string";
}

/** Stops a disabled link from navigating, with any button, or running its own handlers. */
function blockActivation(event: React.MouseEvent) {
  event.preventDefault();
  event.stopPropagation();
}

/**
 * The `asChild` path. A link child stays a link: it takes the button's classes
 * and props, with no button role. A disabled link is marked `aria-disabled`,
 * leaves the tab order unless `focusableWhenDisabled` is set, and ignores
 * clicks. Any other child renders through Base UI's Button, which owns `type`,
 * `disabled` and keyboard activation. A plain tag that is not a <button>
 * defaults to `nativeButton={false}`, so it keeps the button role. [BD-2016]
 */
const ButtonSlot = React.forwardRef<
  HTMLElement,
  Omit<ButtonPrimitive.Props, "render" | "className"> & {
    render: React.ReactElement;
    className?: string;
  }
>(({ render, children, ...props }, ref) => {
  // Layers passed to the slot go inside the child element, because the
  // child's own props win the merge and would replace them.
  const element = children === undefined ? render : React.cloneElement(render, undefined, children);
  // A caller's `nativeButton={true}` keeps a custom child on the button path, even when it takes an `href` as data.
  const isLink = props.nativeButton !== true && isLinkElement(element);
  const {
    style,
    disabled,
    focusableWhenDisabled,
    nativeButton: _nativeButton,
    type: _type,
    onClick,
    onKeyDown,
    onKeyUp,
    onPointerDown,
    ...linkProps
  } = props;
  const state = { disabled: Boolean(disabled) };
  // The disabled attributes go on the child itself, so its own props cannot
  // undo them in the merge.
  const disabledLink =
    isLink && disabled
      ? React.cloneElement(element, {
          "aria-disabled": true,
          tabIndex: focusableWhenDisabled ? (element.props.tabIndex ?? linkProps.tabIndex) : -1,
          onClick: blockActivation,
          onClickCapture: blockActivation,
          onAuxClickCapture: blockActivation,
        })
      : undefined;
  const link = useRender({
    enabled: isLink,
    render: disabledLink ?? element,
    ref,
    state,
    props: {
      ...linkProps,
      ...(disabled ? undefined : { onClick, onKeyDown, onKeyUp, onPointerDown }),
      style: isStyleCallback(style) ? style(state) : style,
    },
  });
  if (isLink) return link;
  // A caller's `nativeButton` wins. Otherwise a plain tag other than <button>, such
  // as a <div> or an <a> with no href, is non-native and keeps its button role.
  const nativeButton = props.nativeButton ?? (!isPlainTag(element.type) || element.type === "button");
  if (element.type === React.Fragment) {
    // This fallback always renders a native <button>, so Enter submits its form.
    return (
      <ButtonPrimitive ref={ref} {...props} nativeButton>
        {element}
      </ButtonPrimitive>
    );
  }
  return <ButtonPrimitive ref={ref} {...props} nativeButton={nativeButton} render={element} />;
});
ButtonSlot.displayName = "ButtonSlot";

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    // Callers written against the Radix API pass the element to become as a
    // child: <Button asChild><Link>…</Link></Button>. Base UI has no asChild,
    // it composes through `render`. Without this the prop reaches the DOM and
    // the anchor nests inside the button instead of replacing it, which stacks
    // the icon above the label and puts a link inside a button.
    if (asChild && React.isValidElement(props.children)) {
      const { children, ...rest } = props
      return (
        <ButtonSlot
          ref={ref}
          className={cn(buttonVariants({ variant, size, className }))}
          {...rest}
          // After the spread, so an explicit asChild child wins over a stray
          // render prop rather than being silently replaced by it.
          // SAFETY: this branch runs only when `asChild` is set, and the caller then
          // owns passing a single element for the slot to clone.
          render={children as React.ReactElement}
        />
      );
    }

    return (
      <ButtonPrimitive
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
