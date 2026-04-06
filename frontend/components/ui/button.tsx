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
    "bg-terracotta text-white shadow-paper hover:shadow-mellow hover:brightness-[1.02] active:translate-y-px",
  secondary:
    "bg-surface-plain text-primary shadow-[inset_0_0_0_1px_rgba(225,191,180,0.45)] hover:bg-surface-low",
  ghost: "bg-transparent text-on-surface hover:bg-surface-low",
};

export function Button(props: ButtonProps) {
  const className = cn(
    "inline-flex items-center justify-center gap-2 rounded-[0.45rem] px-4 py-2.5 text-sm font-semibold transition",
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
