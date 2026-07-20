"use client"

import * as React from "react"
import * as SelectPrimitive from "@radix-ui/react-select"
import { Check, ChevronDown, ChevronUp } from "lucide-react"
import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-mobile"
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer"

const SelectPrimitiveRoot = SelectPrimitive.Root
const SelectGroup = SelectPrimitive.Group
const SelectValue = SelectPrimitive.Value

const SelectTrigger = React.forwardRef(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Trigger
    ref={ref}
    className={cn(
      "flex h-9 w-full items-center justify-between whitespace-nowrap rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm ring-offset-background data-[placeholder]:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50 [&>span]:line-clamp-1 select-none",
      className
    )}
    {...props}>
    {children}
    <SelectPrimitive.Icon asChild>
      <ChevronDown className="h-4 w-4 opacity-50" />
    </SelectPrimitive.Icon>
  </SelectPrimitive.Trigger>
))
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName

const SelectScrollUpButton = React.forwardRef(({ className, ...props }, ref) => (
  <SelectPrimitive.ScrollUpButton
    ref={ref}
    className={cn("flex cursor-default items-center justify-center py-1", className)}
    {...props}>
    <ChevronUp className="h-4 w-4" />
  </SelectPrimitive.ScrollUpButton>
))
SelectScrollUpButton.displayName = SelectPrimitive.ScrollUpButton.displayName

const SelectScrollDownButton = React.forwardRef(({ className, ...props }, ref) => (
  <SelectPrimitive.ScrollDownButton
    ref={ref}
    className={cn("flex cursor-default items-center justify-center py-1", className)}
    {...props}>
    <ChevronDown className="h-4 w-4" />
  </SelectPrimitive.ScrollDownButton>
))
SelectScrollDownButton.displayName = SelectPrimitive.ScrollDownButton.displayName

const SelectContent = React.forwardRef(({ className, children, position = "popper", ...props }, ref) => {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        ref={ref}
        className={cn(
          "relative z-50 max-h-96 min-w-[8rem] overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
          position === "popper" &&
            "data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1",
          className
        )}
        position={position}
        {...props}>
        <SelectScrollUpButton />
        <SelectPrimitive.Viewport
          className={cn("p-1", position === "popper" &&
            "h-[var(--radix-select-trigger-height)] w-full min-w-[var(--radix-select-trigger-width)]")}>
          {children}
        </SelectPrimitive.Viewport>
        <SelectScrollDownButton />
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  )
})
SelectContent.displayName = SelectPrimitive.Content.displayName

/**
 * Responsive Select: on desktop it renders the standard Radix Select; on
 * mobile it routes the dropdown into a bottom-sheet Drawer so options are easy
 * to tap. It keeps the Radix Root mounted (so <SelectValue/> still reflects the
 * chosen value) but suppresses Radix's own popup and drives a vaul Drawer with
 * the options extracted from the passed <SelectContent>.
 */
const MobileAwareSelect = ({
  children,
  value,
  onValueChange,
  defaultValue,
  open: openProp,
  onOpenChange: onOpenChangeProp,
  ...props
}) => {
  const isMobile = useIsMobile()
  const [internalOpen, setInternalOpen] = React.useState(false)

  if (!isMobile) {
    return (
      <SelectPrimitiveRoot
        open={openProp}
        onOpenChange={onOpenChangeProp}
        value={value}
        onValueChange={onValueChange}
        defaultValue={defaultValue}
        {...props}
      >
        {children}
      </SelectPrimitiveRoot>
    )
  }

  const childArray = React.Children.toArray(children)
  const triggerEl = childArray.find((c) => c?.type === SelectTrigger)
  const contentEl = childArray.find((c) => c?.type === SelectContent)
  const items = contentEl
    ? React.Children.toArray(contentEl.props.children).filter((c) => c?.props?.value !== undefined)
    : []

  const isOpen = openProp !== undefined ? openProp : internalOpen
  const setOpen = (v) => {
    onOpenChangeProp?.(v)
    setInternalOpen(v)
  }

  const handleSelect = (val) => {
    onValueChange?.(val)
    setOpen(false)
  }

  return (
    <SelectPrimitiveRoot
      value={value}
      onValueChange={onValueChange}
      defaultValue={defaultValue}
      open={false}
      onOpenChange={() => {}}
      {...props}
    >
      {triggerEl
        ? React.cloneElement(triggerEl, {
            onClick: (e) => {
              triggerEl.props.onClick?.(e)
              setOpen(true)
            },
          })
        : null}
      <Drawer open={isOpen} onOpenChange={setOpen}>
        <DrawerContent className="max-h-[80vh]">
          <DrawerTitle className="sr-only">Select an option</DrawerTitle>
          <div className="overflow-y-auto p-2 max-h-[70vh]">
            {items.map((item) => (
              <button
                key={item.props.value}
                type="button"
                onClick={() => handleSelect(item.props.value)}
                className={cn(
                  "flex w-full items-center justify-between rounded-lg px-4 py-3.5 text-sm select-none transition-colors active:bg-accent min-h-[44px]",
                  value === item.props.value && "bg-accent text-accent-foreground font-medium"
                )}
              >
                <span>{item.props.children}</span>
                {value === item.props.value && <Check className="w-4 h-4 text-primary" />}
              </button>
            ))}
          </div>
        </DrawerContent>
      </Drawer>
    </SelectPrimitiveRoot>
  )
}

const SelectLabel = React.forwardRef(({ className, ...props }, ref) => (
  <SelectPrimitive.Label
    ref={ref}
    className={cn("px-2 py-1.5 text-sm font-semibold", className)}
    {...props} />
))
SelectLabel.displayName = SelectPrimitive.Label.displayName

const SelectItem = React.forwardRef(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    className={cn(
      "relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-2 pr-8 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
      className
    )}
    {...props}>
    <span className="absolute right-2 flex h-3.5 w-3.5 items-center justify-center">
      <SelectPrimitive.ItemIndicator>
        <Check className="h-4 w-4" />
      </SelectPrimitive.ItemIndicator>
    </span>
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
  </SelectPrimitive.Item>
))
SelectItem.displayName = SelectPrimitive.Item.displayName

const SelectSeparator = React.forwardRef(({ className, ...props }, ref) => (
  <SelectPrimitive.Separator
    ref={ref}
    className={cn("-mx-1 my-1 h-px bg-muted", className)}
    {...props} />
))
SelectSeparator.displayName = SelectPrimitive.Separator.displayName

// Export `Select` as the responsive MobileAwareSelect so every dropdown in the
// app automatically uses the bottom-sheet Drawer on mobile.
const Select = MobileAwareSelect

export {
  Select,
  MobileAwareSelect,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
  SelectScrollUpButton,
  SelectScrollDownButton,
}