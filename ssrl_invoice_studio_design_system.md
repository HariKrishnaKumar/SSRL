---
name: "SSRL Invoice Studio"
description: "A focused, high-clarity mobile-first PWA design system for single-operator transport invoicing in Light and Dark modes."
---

## Overview

SSRL Invoice Studio is a private, single-operator transport invoicing utility designed for speed, legibility, and zero cognitive clutter. The visual language blends utilitarian clarity with crisp financial-document precision: clean neutral surfaces, 1px hairline borders, subtle elevation, and high-contrast teal primary actions. Every screen is structured around a linear four-step workflow with Indian Rupee (`₹`) tabular figures and `DD/MM/YYYY` dates.

## Colors

The palette anchors on accent teal (`#0D9F8E`) paired with deep dark-teal text (`#032622`) on primary action buttons for crisp contrast. Neutral grey-blue surfaces define Light mode (`#F3F6FA` canvas with `#FFFFFF` cards), while Dark mode uses deep navy-slate (`#0B1117` canvas with `#111C25` panels). Semantic status hues—warning amber (`#F0C16E`), error red (`#E06B6B`), and success green (`#3FB68B`)—are reserved strictly for validation states, review highlights, and status chips.

```yaml
colors:
  primary: "#0D9F8E"
  on-primary: "#032622"
  primary-hover: "#0B8C7D"
  warning: "#F0C16E"
  on-warning: "#2D1E00"
  error: "#E06B6B"
  on-error: "#2B0606"
  success: "#3FB68B"
  on-success: "#04261A"
  light:
    background: "#F3F6FA"
    on-background: "#111923"
    surface: "#FFFFFF"
    on-surface: "#111923"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F8FAFC"
    surface-container: "#EEF2F7"
    surface-container-high: "#E4EAF2"
    on-surface-variant: "#475569"
    outline: "#64748B"
    outline-variant: "#CBD5E1"
    primary-container: "#D8F5F0"
    on-primary-container: "#043D36"
    warning-container: "#FEF3DC"
    on-warning-container: "#6B4400"
    error-container: "#FDECEC"
    on-error-container: "#7F1D1D"
    success-container: "#E2F7EE"
    on-success-container: "#0B4F38"
  dark:
    background: "#0B1117"
    on-background: "#E6EDF3"
    surface: "#111C25"
    on-surface: "#E6EDF3"
    surface-container-lowest: "#080D12"
    surface-container-low: "#111C25"
    surface-container: "#16232E"
    surface-container-high: "#1D2C3A"
    on-surface-variant: "#94A3B8"
    outline: "#64748B"
    outline-variant: "#243444"
    primary-container: "#0A3A35"
    on-primary-container: "#76EFE0"
    warning-container: "#3B2B10"
    on-warning-container: "#F8D794"
    error-container: "#3E181B"
    on-error-container: "#F5A3A3"
    success-container: "#113328"
    on-success-container: "#7BE0BA"
```

## Typography

Inter provides clean geometric legibility for headings, form labels, and dense invoice tables, paired with Source Code Pro for the AI extraction prompt and JSON payload blocks. All currency amounts, dates, and table figures use `tabular-nums` for vertical alignment.

```yaml
typography:
  headline-lg:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  title-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

Mobile-first single-column layout at `390px` with `16px` horizontal page margins and `44px` minimum touch targets on all buttons and interactive controls. At `768px` (tablet) and `1280px` (desktop), workspace screens expand into centered containers or two-column side-by-side layouts (such as source image on the left and verification fields on the right) without horizontal page overflow. Tables scroll horizontally inside their own bounded container.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 16px
```

## Elevation & Depth

Surfaces rely on crisp `1px` soft borders (`outline-variant`) paired with subtle, low-opacity ambient shadows on Light cards and tonal surface stepping (`#0B1117` to `#111C25` to `#16232E`) in Dark mode. No glassmorphism, backdrop blur, or heavy drop shadows are used.

## Shapes

Cards use a `12px` to `16px` corner radius (`rounded-md` / `rounded-lg`), inputs and primary buttons use `10px` (`rounded`), and status chips use pill radii (`rounded-full`).

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp and functional, animating only color, opacity, and transform. Interactive controls respond within `100ms`, while sheets and dialogs enter over `200ms`.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Copy is direct, plain-spoken, and task-oriented in sentence case. Monetary figures always use Indian Rupee (`₹`) with Indian digit grouping (`₹1,24,500`) and dates use `DD/MM/YYYY`. No placeholder Latin, no marketing buzzwords, and no ambiguous action labels.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Toggle** → `@components/toggle.html` — `toggle-standard`, `toggle-label`, `toggle-description`
