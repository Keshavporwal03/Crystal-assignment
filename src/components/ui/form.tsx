import * as React from 'react'
import * as LabelPrimitive from '@radix-ui/react-label'
import { cn } from '@/lib/utils'

export const Label = ({ className, ...p }: React.ComponentProps<typeof LabelPrimitive.Root>) => (
  <LabelPrimitive.Root className={cn('text-sm font-medium', className)} {...p} />
)
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input
    ref={ref}
    className={cn('flex h-9 w-full rounded-md border bg-card px-3 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:border-ring disabled:opacity-50 aria-[invalid=true]:border-danger', className)}
    {...p}
  />
))
Input.displayName = 'Input'
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => (
  <textarea
    ref={ref}
    className={cn('flex min-h-28 w-full rounded-md border bg-card px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:border-ring disabled:opacity-50 aria-[invalid=true]:border-danger', className)}
    {...p}
  />
))
Textarea.displayName = 'Textarea'
export const FieldError = ({ message }: { message?: string }) =>
  message ? <p role="alert" className="mt-1 text-xs text-danger">{message}</p> : null
