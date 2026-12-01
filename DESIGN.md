# Design System Document: The High-End Editorial Experience

## 1. Overview & Creative North Star
**Creative North Star: "The Quiet Authority"**

In an era of digital noise and sensationalism, this design system is built to evoke the weight and permanence of a physical broadsheet while maintaining the fluid speed of a modern application. We are moving away from "app-like" genericism toward a digital editorial experience. 

The aesthetic is defined by **Asymmetric Balance**. We reject the rigid, centered grid in favor of layouts that use intentional white space to guide the eye. By leveraging high-contrast typography scales and overlapping tonal layers, we create an environment that feels curated, not just populated. Every pixel should feel like it was placed by an editor, not an algorithm.

---

## 2. Colors
Our palette is rooted in a "paper-and-ink" philosophy, modernized through sophisticated neutrals and a deep, intellectual navy.

- **Primary & Secondary Roles:** The `primary` (#545e76) and `secondary` (#48617e) tones provide the "Editorial Ink." These are reserved for high-level brand moments, primary CTAs, and active states.
- **The "No-Line" Rule:** To achieve a premium feel, **1px solid borders are prohibited for sectioning content.** Boundaries must be defined through background color shifts. For example, a card using `surface_container_lowest` (#ffffff) should sit on a `surface_container_low` (#f1f4f6) background. This creates a soft, sophisticated transition that feels like high-quality stationery.
- **Surface Hierarchy & Nesting:** Treat the UI as a series of physical layers. 
    - Use `surface` (#f8f9fa) as the base.
    - Use `surface_container_low` for large section blocks.
    - Use `surface_container_highest` (#dbe4e7) for interactive elements like search bars or inactive inputs.
- **Signature Textures:** For hero backgrounds or major calls to action, use a subtle linear gradient transitioning from `primary` (#545e76) to `primary_dim` (#48526a) at a 45-degree angle. This adds "soul" and depth that flat hex codes cannot provide.

---

## 3. Typography
Typography is our primary tool for establishing trust and authority. 

- **The Editorial Voice (Newsreader):** All `display` and `headline` tokens utilize Newsreader. This high-quality serif evokes the heritage of investigative journalism. Use `display-lg` (3.5rem) with tighter letter-spacing for high-impact headlines to create a "front page" feel.
- **The Functional Truth (Public Sans):** All `body`, `label`, and `title` tokens utilize Public Sans. Its neutral, geometric construction provides maximum legibility for long-form reading and functional UI elements.
- **The Hierarchy Strategy:** Establish authority by pairing a large `headline-lg` serif with a much smaller `label-md` uppercase tag in Public Sans. This contrast in scale and style communicates a clear information hierarchy immediately.

---

## 4. Elevation & Depth
We eschew traditional "Material" drop shadows in favor of **Tonal Layering**.

- **The Layering Principle:** Depth is achieved by stacking surface tiers. A `surface_container_lowest` card placed on a `surface_container_low` background creates a natural, tactile lift.
- **Ambient Shadows:** When a floating element (like a FAB or a Modal) is required, use extra-diffused shadows.
    - **Shadow Color:** Tint the shadow using `on_surface` (#2b3437) at 4%–8% opacity.
    - **Blur:** Use large values (20px–40px) to mimic natural ambient light.
- **The "Ghost Border" Fallback:** If a border is required for accessibility, it must be a **Ghost Border**: use `outline_variant` (#abb3b7) at 15% opacity. Never use 100% opaque borders.
- **Glassmorphism:** For mobile navigation bars or sticky headers, use `surface` (#f8f9fa) at 85% opacity with a `backdrop-filter: blur(20px)`. This allows content to bleed through softly, keeping the user grounded in the "whole" story.

---

## 5. Components

### Buttons
- **Primary:** Solid `primary` (#545e76) with `on_primary` (#f7f7ff) text. Use `md` (0.375rem) roundedness for a modern, sharp look.
- **Secondary:** Use the "Ghost Border" (outline_variant @ 20%) with `primary` text.
- **Tertiary:** Pure text with `primary` color; no container.

### Cards & Feed Items
- **Rule:** **No divider lines.** Separate articles using the Spacing Scale (minimum 32px vertical gap) or by alternating `surface` and `surface_container_low` backgrounds.
- **Layout:** Experiment with asymmetric image placements (e.g., a 4:5 aspect ratio image justified to the right with the headline overlapping the left edge slightly).

### Perspective Chips
- Used for switching between different viewpoints of a story.
- **Selected:** `secondary_container` (#d1e4ff) with `on_secondary_container` (#3a5470).
- **Unselected:** `surface_container_high` (#e3e9ec) with `on_surface_variant` (#586064).

### Input Fields
- Use `surface_container_highest` (#dbe4e7) as the fill color with a 2px bottom-only border in `outline` (#737c7f) when focused. This mimics the look of a signature line on a document.

### The "Truth Meter" (Custom Component)
- A specialized component for this design system to show "multiple perspectives." Use a thin horizontal track using `surface_container_high` with a sliding indicator in `secondary`. Avoid harsh colors; use tonal shifts to show leanings.

---

## 6. Do's and Don'ts

### Do
- **Do** embrace white space. If a layout feels "full," it is likely too crowded for this brand.
- **Do** use `newsreader` for numbers and dates in article metadata to maintain the editorial feel.
- **Do** use `surface_container_lowest` (#ffffff) for the actual reading surface of an article to reduce eye strain.

### Don't
- **Don't** use pure black (#000000) for text. Use `on_surface` (#2b3437) to maintain a premium, slightly softer ink-on-paper feel.
- **Don't** use standard 1px dividers to separate list items. Use whitespace or subtle shifts in `surface` tones.
- **Don't** use high-vibrancy "news red" for errors. Use the sophisticated `error` (#9e3f4e) which feels more like an editor's pen than a system warning.