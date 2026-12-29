import { tv } from 'tailwind-variants'
import { sizeVariants } from '~/shared/variants/size'

export const datePickerWrapperUi = tv({
  base: 'w-full min-w-0',
})

export const datePickerTriggerUi = tv({
  extend: sizeVariants,
  base: 'input-shadow flex w-full min-w-0 cursor-pointer items-center justify-between gap-3 rounded-md border border-border bg-background px-3 py-1 text-left text-base text-foreground tabular-nums select-none md:text-sm focus-visible:ring-1 focus-visible:ring-border-focus focus-visible:outline-none pointer-coarse:min-h-11',
  variants: {
    empty: { true: 'text-placeholder', false: '' },
    error: { true: 'border-error text-error focus-visible:ring-error', false: '' },
    disabled: { true: 'pointer-events-none opacity-70', false: '' },
    readonly: { true: 'opacity-70', false: '' },
  },
})

export const datePickerMenuUi = tv({
  base: 'rounded-md border border-border bg-modal shadow-md will-change-[transform,opacity] data-[state=open]:data-[side=top]:animate-slideDownAndFade data-[state=open]:data-[side=right]:animate-slideLeftAndFade data-[state=open]:data-[side=bottom]:animate-slideUpAndFade data-[state=open]:data-[side=left]:animate-slideRightAndFade',
})
