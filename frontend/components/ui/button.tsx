import Link from "next/link";

import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost";

interface BaseProps {
  children: React.ReactNode;
  className?: string;
  variant?: Variant;
}

type ButtonProps =
  | (BaseProps & React.ButtonHTMLAttributes<HTMLButtonElement> & { href?: never })
  | (BaseProps & { href: string });

const variants: Record<Variant, string> = {
  primary:
    "bg-terracotta text-white shadow-paper hover:opacity-95 active:translate-y-px",
  secondary:
    "bg-surface-low text-primary ring-1 ring-outline-soft/40 hover:bg-surface-high",
  ghost: "bg-transparent text-on-surface hover:bg-surface-low",
};

export function Button(props: ButtonProps) {
  const className = cn(
    "inline-flex items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold transition",
    variants[props.variant ?? "primary"],
    props.className,
  );

  if ("href" in props && props.href) {
    const { children, href } = props;
    return (
      <Link className={className} href={href}>
        {children}
      </Link>
    );
  }

  const buttonProps = props as BaseProps &
    React.ButtonHTMLAttributes<HTMLButtonElement>;
  const { children, type, ...rest } = buttonProps;
  return (
    <button className={className} type={type ?? "button"} {...rest}>
      {children}
    </button>
  );
}
