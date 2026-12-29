---
kind: decision
state: draft
title: Our own interface parts
words: [select with a search box, build it or take one, class has no effect, supa components, design system, ui kit, supabutton, component library, buttons, inputs, modal, reka, headless, tailwind variants, why not shadcn or vuetify]
covers: [app/shared/ui/**]
relates: [platform.layers, tech.map]
---

Buttons, inputs, windows and menus are our own. They live in `app/shared/ui`, their names start with `Supa`, and they can be used everywhere without an import.

## How they are made

- **Reka UI** gives dropdowns, date pickers, steppers and switches their behaviour: keyboard, focus, screen readers, positions. The other parts are plain HTML, so check keyboard and focus yourself, above all for windows.
- **Tailwind Variants** describes the look of parts with several sizes, colors or states.
- Most parts accept `ui` to change the classes of their inner pieces from outside.

## Rules

- A part knows nothing about Planify. If it needs an event or an account, it belongs to an entity or a feature.
- Look at `/ui` in the local app before you build a new part: most of them are shown there.
- Dates, times and lists always use the shared parts: `SupaDatePickerRange` for one or several days, `SupaDatePicker` for a single day, `SupaInput type="time"`, `SupaDropdown`. If a part lacks something, improve the part. A test refuses the browser's own date, time and select fields outside `app/shared/ui`.
- `SupaCalendar` and both date pickers take their look from one file, `calendar.ts`.
- A color name without a definition in the theme does nothing and gives no error. Check it in the browser.
