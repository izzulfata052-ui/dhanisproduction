---
name: Dhanis Pro
description: Sistem desain "Monochrome Studio Black & White" (100% self-hosted fonts, WCAG AA/AAA) untuk platform penyewaan perlengkapan event Dhanis Production Yogyakarta.
colors:
  studio-ground: "#F8F8F8"
  studio-white: "#FFFFFF"
  studio-subtle: "#F0F0F0"
  anchor-black: "#0A0A0A"
  night-black: "#0A0A0A"
  console-black: "#141414"
  elevated-black: "#1F1F1F"
  ink-black: "#000000"
  accent-light: "#0A0A0A"
  accent-light-hover: "#262626"
  tint-light: "#EDEDED"
  accent-dark: "#FFFFFF"
  accent-dark-hover: "#E5E5E5"
  tint-dark: "#242424"
  muted-light: "#4A4A4A"
  muted-dark: "#B5B5B5"
  hairline-light: "#DFDFDF"
  border-strong-light: "#595959"
  hairline-dark: "#2B2B2B"
  border-strong-dark: "#858585"
  status-success-light: "#146C36"
  status-success-bg-light: "#ECFDF3"
  status-warning-light: "#8A4505"
  status-warning-bg-light: "#FFF8EB"
  status-error-light: "#B42318"
  status-error-bg-light: "#FEF3F2"
  status-info-light: "#1D3557"
  status-info-bg-light: "#EDF2F8"
  status-success-dark: "#4ADE80"
  status-success-bg-dark: "#11281B"
  status-warning-dark: "#FBBF24"
  status-warning-bg-dark: "#2B2009"
  status-error-dark: "#F87171"
  status-error-bg-dark: "#2E1517"
  status-info-dark: "#93C5FD"
  status-info-bg-dark: "#1A2742"
typography:
  display:
    fontFamily: "Familjen Grotesk, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(2.05rem, 3.9vw, 3.4rem)"
    fontWeight: 700
    lineHeight: 1.07
    letterSpacing: "-0.028em"
  headline:
    fontFamily: "Familjen Grotesk, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(1.55rem, 2.6vw, 2.2rem)"
    fontWeight: 700
    lineHeight: 1.14
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Familjen Grotesk, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(1.28rem, 1.9vw, 1.65rem)"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Source Sans 3, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "ui-monospace, SFMono-Regular, Cascadia Mono, Consolas, monospace"
    fontSize: "0.78rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.02em"
rounded:
  sm: "3px"
  md: "5px"
  lg: "8px"
  xl: "10px"
spacing:
  space-1: "4px"
  space-2: "8px"
  space-3: "12px"
  space-4: "16px"
  space-5: "20px"
  space-6: "24px"
  space-8: "32px"
  space-10: "40px"
  space-12: "48px"
  space-16: "64px"
components:
  button-primary:
    backgroundColor: "{colors.accent-light}"
    textColor: "#FFFFFF"
    rounded: "{rounded.md}"
    padding: "10px 18px"
  button-secondary:
    backgroundColor: "{colors.studio-white}"
    textColor: "{colors.ink-black}"
    rounded: "{rounded.md}"
    padding: "10px 18px"
  card-surface:
    backgroundColor: "{colors.studio-white}"
    textColor: "{colors.ink-black}"
    rounded: "{rounded.lg}"
    padding: "20px"
  input-field:
    backgroundColor: "{colors.studio-white}"
    textColor: "{colors.ink-black}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
  chip-selected:
    backgroundColor: "{colors.accent-light}"
    textColor: "#FFFFFF"
    rounded: "{rounded.md}"
    padding: "8px 14px"
---

# Design System: Dhanis Pro

## Overview

**Creative North Star: "Monochrome Studio Black & White"**

Dhanis Pro uses 100% self-hosted `.woff2` typography (`Familjen Grotesk` + `Source Sans 3`) on a crisp monochrome Black & White palette: light mode pairs pure black ink (`#000000`), near-black controls (`#0A0A0A`), and neutral muted text (`#4A4A4A`) over white/light surfaces (`#FFFFFF`, `#F8F8F8`, `#F0F0F0`); dark mode inverts cleanly to pure white ink/controls (`#FFFFFF` with `#0A0A0A` text on active fills) and neutral muted text (`#B5B5B5`) over deep charcoal-black surfaces (`#0A0A0A`, `#141414`, `#1F1F1F`). Semantic status badges (`success`, `warning`, `error`, `info`), Google rating stars, and the WhatsApp icon retain their functional hues for instant recognition.

## Verified Contrast & Self-Hosted Typography

- **Display:** `Familjen Grotesk` (`600`, `700` self-hosted `.woff2`)
- **UI & Tabular Pricing:** `Source Sans 3` (`400`, `600`, `700` self-hosted `.woff2`, `font-variant-numeric: tabular-nums`)
- **Strict Restraint:** Primary buttons and active controls use monochrome `#0A0A0A` fill with `#FFFFFF` text in light mode and inverted `#FFFFFF` fill with `#0A0A0A` text in dark mode. Zero broken `--color-obsidian` variables, zero wireframe dashed borders on empty states, and zero external Google Fonts blocking.
