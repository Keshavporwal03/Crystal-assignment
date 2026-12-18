import * as DialogPrimitive from '@radix-ui/react-dialog'
import { cn } from '@/lib/utils'

export const Dialog = DialogPrimitive.Root
export const DialogTrigger = DialogPrimitive.Trigger
export const DialogClose = DialogPrimitive.Close
export const DialogTitle = DialogPrimitive.Title
export const DialogDescription = DialogPrimitive.Description

/** Left-side drawer used for the mobile navigation. */
export const Drawer = ({ className, children, ...p }: React.ComponentProps<typeof DialogPrimitive.Content>) => (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/40" />
    <DialogPrimitive.Content className={cn('fixed inset-y-0 left-0 z-50 w-72 border-r bg-card shadow-xl', className)} {...p}>
      {children}
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
)
