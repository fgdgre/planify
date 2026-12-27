import type { TourStep } from '@shared/api/demo/director-protocol'

export interface DemoStepCopy {
  step: TourStep
  title: string
  text: string
}

/** One entry per tour step, in the order the embedded demo plays them. */
export const demoSteps: readonly DemoStepCopy[] = [
  { step: 1, title: 'Every account on one calendar', text: 'Each account keeps its color. Switch one off, and you see what you would miss.' },
  { step: 2, title: 'Notes live inside the meeting', text: 'Write down what you agreed on. Other guests never see it.' },
  { step: 3, title: 'You know what comes next', text: 'Home shows the next meeting, free time, and overlaps between your accounts.' },
  { step: 4, title: 'You hear what changed', text: 'New, moved and cancelled meetings of all accounts are in one list.' },
  { step: 5, title: 'Now you try', text: 'Open an event, write a note, or switch an account off. It is a sample day, so nothing can break.' },
]
