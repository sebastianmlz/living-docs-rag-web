import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const alertVariants = cva(
  "group/alert relative grid w-full rounded-lg text-left has-data-[slot=alert-action]:pr-18 has-[>svg]:grid-cols-[auto_1fr] *:[svg]:row-span-2 *:[svg]:translate-y-0.5",
  {
    variants: {
      variant: {
        default: [
          "gap-0.5 border bg-card px-2.5 py-2 text-sm text-card-foreground has-[>svg]:gap-x-2 *:[svg]:text-current *:[svg:not([class*='size-'])]:size-4",
          "*:data-[slot=alert-description]:text-balance *:data-[slot=alert-description]:text-muted-foreground md:*:data-[slot=alert-description]:text-pretty [&_p:not(:last-child)]:mb-4",
        ],
        destructive: "border-l-destructive [&>svg]:text-destructive",
        neutral: "border-l-muted-foreground [&>svg]:text-muted-foreground",
      },
    },
    compoundVariants: [
      {
        variant: ["destructive", "neutral"],
        className: [
          "gap-x-3 gap-y-1 border-0 border-l-[3px] bg-muted px-4 py-3.5 text-base leading-[1.6] text-foreground [&>svg]:size-5",
          "*:data-[slot=alert-title]:font-semibold *:data-[slot=alert-title]:leading-[1.4]",
          "[&_p+p]:mt-1.5 [&_p+p]:text-sm [&_p+p]:leading-[1.4] [&_p+p]:text-muted-foreground",
          "[&>button]:col-start-2 [&>button]:mt-2 [&>button]:justify-self-start",
        ],
      },
    ],
    defaultVariants: {
      variant: "default",
    },
  }
)

function Alert({
  className,
  variant,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  )
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn(
        "font-medium group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

function AlertDescription({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        "[&_a]:underline [&_a]:underline-offset-3 [&_a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

function AlertAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-action"
      className={cn("absolute top-2 right-2", className)}
      {...props}
    />
  )
}

export { Alert, AlertTitle, AlertDescription, AlertAction }
