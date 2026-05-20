---
name: Control-Lab EPActg Light
colors:
  surface: '#f9f9f9'
  surface-dim: '#dadada'
  surface-bright: '#f9f9f9'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f3f3'
  surface-container: '#eeeeee'
  surface-container-high: '#e8e8e8'
  surface-container-highest: '#e2e2e2'
  on-surface: '#1a1c1c'
  on-surface-variant: '#3c4b37'
  inverse-surface: '#2f3131'
  inverse-on-surface: '#f1f1f1'
  outline: '#6c7b65'
  outline-variant: '#bbcbb2'
  surface-tint: '#006e00'
  primary: '#006e00'
  on-primary: '#ffffff'
  primary-container: '#09d308'
  on-primary-container: '#005400'
  inverse-primary: '#31e526'
  secondary: '#09696c'
  on-secondary: '#ffffff'
  secondary-container: '#a0edf0'
  on-secondary-container: '#136d70'
  tertiary: '#775083'
  on-tertiary: '#ffffff'
  tertiary-container: '#d5a6e0'
  on-tertiary-container: '#5f396a'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#77ff61'
  primary-fixed-dim: '#31e526'
  on-primary-fixed: '#002200'
  on-primary-fixed-variant: '#005300'
  secondary-fixed: '#a3f0f3'
  secondary-fixed-dim: '#87d3d6'
  on-secondary-fixed: '#002021'
  on-secondary-fixed-variant: '#004f52'
  tertiary-fixed: '#fad7ff'
  tertiary-fixed-dim: '#e6b6f1'
  on-tertiary-fixed: '#2e0a3b'
  on-tertiary-fixed-variant: '#5e386a'
  background: '#f9f9f9'
  on-background: '#1a1c1c'
  surface-variant: '#e2e2e2'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
  data-mono:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
rounded:
  sm: 0.5rem
  DEFAULT: 1rem
  md: 1.5rem
  lg: 2rem
  xl: 3rem
  full: 9999px
spacing:
  base: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  gutter: 20px
  margin: 24px
---

## Brand & Style

The design system is engineered for the high-stakes environment of clinical laboratories and technical research facilities, optimized for daylight-filled diagnostic centers and brightly lit medical offices. The brand personality is rooted in **Clinical Precision**, **Unwavering Reliability**, and **Operational Efficiency**. It avoids unnecessary ornamentation to minimize cognitive load for technicians and researchers.

The visual style is **Corporate Modern with a Clinical edge**, utilizing a high-performance Light Mode. It prioritizes clarity and a systematic distribution of information. By utilizing a "Clean-Lab" aesthetic—characterized by crisp white surfaces, subtle tonal layering, and a disciplined use of vibrant technical color—the UI evokes a sense of advanced, organized, and professional capability. The emotional response is one of clarity, hygiene, and trust in the underlying data.

## Colors

The palette for this design system is strictly functional, utilizing a high-visibility primary green and distinct pastel technical accents against a sterile, high-brightness base.

- **Primary Forest Green (#09d308):** Used for "Active" states, "Success" indicators, and validated data points. This vibrant green provides a high-visibility signal for critical status updates.
- **Secondary Arctic Sky (#9fecef):** A bright, cool cyan used for secondary interactive elements, informational callouts, and technical utilities that need to be distinct from the primary action path without being aggressive.
- **Tertiary Soft Orchid (#e9b9f4):** A muted purple introduced for specialized technical metadata, grouping distinct data streams, or non-critical status indicators requiring visual separation.
- **Surface Strategy:** The background utilizes pure whites and ultra-light cool greys (#f4f4f4) to maximize legibility and maintain a "clinical" sterile environment. Surface containers use subtle shifts in value to define boundaries.
- **Typography Contrast:** Text colors are tiered using deep neutral tones to ensure AAA accessibility, essential for high-density data reading in technical settings.

## Typography

This design system utilizes **Inter** exclusively to leverage its exceptional legibility and systematic weight distribution. 

For technical data, the design system mandates the use of **Tabular Lining figures** (`tnum`, `lnum`) to ensure that columns of numbers align perfectly in data tables and reports. 

- **Headlines:** Use Semi-Bold (600) or Bold (700) weights with slight negative letter-spacing to maintain a compact, authoritative feel.
- **Body Text:** Set at 14px or 16px to balance information density with readability.
- **Labels:** Small caps or increased letter-spacing are used for metadata labels to distinguish them from interactive content.
- **Contrast:** In this light mode implementation, ensure dark text maintains a minimum contrast ratio of 4.5:1 against its container.

## Layout & Spacing

The design system employs a **12-column fluid grid** for desktop, transitioning to a **4-column grid** for mobile. A strict **8px spatial grid** governs all padding and margins to ensure visual rhythm.

- **Information Density:** In data-heavy views, the "Compact" spacing model (4px/8px increments) is used to minimize scrolling.
- **Module Separation:** Sections are separated by large 32px (xl) gaps to clearly define the hierarchy of different lab processes.
- **Alignment:** All elements must align to the baseline grid to maintain the "Clinical" aesthetic. Vertical rhythm is prioritized to allow the eye to scan tabular data quickly from left to right.

## Elevation & Depth

The design system avoids dramatic shadows in favor of **Tonal Layers** and **Subtle Contrast**. This reinforces the high-performance, light-mode aesthetic of a modern laboratory control system.

- **Level 0 (Base):** Global canvas background, using the neutral-f4 surface.
- **Level 1 (Surface):** White cards and containers, defined by a 1px subtle neutral border or a very soft, light-gray shadow.
- **Level 2 (Overlay):** Used for dropdowns and tooltips. These utilize a crisp, defined light shadow to suggest "floating" without breaking the clean aesthetic.
- **Focus States:** Interactive elements use a 2px offset ring in Secondary Arctic Sky (#9fecef) to ensure high visibility against light surfaces.

## Shapes

The design system uses a **Pill-shaped (1rem)** rounding strategy. This pronounced corner radius provides a softer, more modern interface that balances the clinical precision of the typography and colors with a highly approachable and ergonomic feel.

- **Small Components:** Checkboxes and small tags use a minimum 0.5rem radius.
- **Large Components:** Cards and modals utilize the 1rem (base) to 2rem (lg) radius to create a distinct, modular look.
- **Interactive Indicators:** Buttons and status chips are often fully rounded (pill-shaped) to maximize their distinctness as touch targets.

## Components

### Buttons
- **Primary Action:** Solid Primary Forest Green (#09d308) with white or high-contrast dark text. 
- **Secondary/Info:** Solid Secondary Arctic Sky (#9fecef) with dark text.
- **Ghost/Tertiary:** Outlined with Secondary Arctic Sky border or simple text links.
- **States:** Hover states should darken the background color by 10% to indicate interactivity. 

### Input Fields
- **Default:** Clean white background, 1px border (#f4f4f4), 1rem radius. 
- **Focus:** Border changes to Secondary Arctic Sky (#9fecef) with a 2px outer ring.
- **Labels:** Always positioned above the input field in Semi-Bold 12px Inter.

### Data Tables
- **Header:** Subtle grey background tint (#f4f4f4) with high-contrast neutral labels.
- **Rows:** 1px bottom border. Hover state uses a very faint green or cyan tint.
- **Cells:** Use `data-mono` typography for all numerical values.

### Status Badges (Chips)
- **Positive:** Light green surface with Primary Forest Green (#09d308) text.
- **System Info:** Light cyan surface with Secondary Arctic Sky (#9fecef) text.
- **Metadata:** Light orchid surface with Tertiary Soft Orchid (#e9b9f4) text.

### Lab-Specific Components
- **Process Steppers:** Clean lines connecting pill-shaped nodes to indicate the workflow of a sample or test.
- **Sensor Reads:** Large-format display cards featuring high-contrast Forest Green values against a crisp white technical surface, used for real-time monitoring.