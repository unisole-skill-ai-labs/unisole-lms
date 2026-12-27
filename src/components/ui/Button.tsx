import React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "../../lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children?: React.ReactNode;
  variant?: "primary" | "secondary" | "outline" | "ghost" | "glass" | "white" | "danger" | "success" | "brand";
  size?: "sm" | "md" | "lg" | "icon";
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
  className?: string;
  type?: "button" | "submit" | "reset";
}

export default function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  icon: Icon,
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  const baseStyles =
    "inline-flex items-center justify-center font-medium rounded-lg transition-colors duration-150 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#09090B] disabled:opacity-50 disabled:pointer-events-none cursor-pointer";

  const sizeStyles = {
    sm: "px-3 py-1.5 text-xs gap-1.5 min-h-[34px]",
    md: "px-4 py-2 text-sm gap-2 min-h-[38px]",
    lg: "px-5 py-2.5 text-sm gap-2 min-h-[44px]",
    icon: "p-2 min-h-[36px] min-w-[36px] rounded-lg",
  };

  const variantStyles = {
    primary:
      "bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm shadow-indigo-500/15 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:text-white dark:shadow-none",
    brand:
      "bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white shadow-sm shadow-indigo-500/20 dark:shadow-none",
    secondary:
      "bg-zinc-100 hover:bg-zinc-200/80 text-zinc-900 border border-zinc-200/70 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-100 dark:border-zinc-700/70",
    outline:
      "border border-zinc-200 hover:bg-zinc-50 hover:border-zinc-300 bg-white text-zinc-700 hover:text-zinc-950 dark:bg-transparent dark:border-zinc-800 dark:hover:bg-zinc-900 dark:hover:border-zinc-700 dark:text-zinc-300 dark:hover:text-zinc-50",
    ghost:
      "bg-transparent hover:bg-zinc-100 text-zinc-600 hover:text-zinc-950 dark:hover:bg-zinc-800/70 dark:text-zinc-400 dark:hover:text-zinc-50",
    glass:
      "border border-white/20 bg-white/10 hover:bg-white/20 text-white backdrop-blur-md shadow-sm",
    white:
      "bg-white hover:bg-zinc-50 text-zinc-950 font-semibold border border-zinc-200 shadow-sm",
    danger:
      "bg-red-600 hover:bg-red-700 text-white shadow-sm focus-visible:ring-red-500",
    success:
      "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm focus-visible:ring-emerald-500",
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        baseStyles,
        sizeStyles[size] || sizeStyles.md,
        variantStyles[variant] || variantStyles.primary,
        className
      )}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin text-current" />
          {children && <span>{children}</span>}
        </>
      ) : (
        <>
          {Icon && <Icon className="w-4 h-4" />}
          {children}
        </>
      )}
    </button>
  );
}
