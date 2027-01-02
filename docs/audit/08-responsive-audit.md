# Layout and accessibility

129 pages, checked before and after batch 3 (December 29, 2026).

## Layout

12 widths from 320 to 2560 px, 1,548 checks.

| Where | Width | Before | After |
|---|---|---|---|
| 24 guest pages (A-09) | 1024 px | 34 px too wide | Fits |
| Player home (A-18) | 320 px | 27 px too wide | Fits |
| Owner, Staff page (A-18) | 320 px | 24 px too wide | Fits |

The second full run also flagged six narrow-width checks on five pages. It measured 90 ms after each resize, before the page settled. Opened directly at 320 and 360 px, all five fit.

## Accessibility

WCAG 2.2 A and AA, automated. This finds perhaps a third of real problems; keyboard and screen reader checks are still needed.

| Rule | Before | After |
|---|---|---|
| Faint text, dark theme (A-13) | 330 places on 96 pages | None |
| Faint text, light theme | 935 places on 127 pages | 132 on 75 pages, before a last round of small fixes. Almost all is white text on the green button |
| Detail lists (A-14) | 12 pages | None |
| Link without a name, wrong label | 2 pages | None |
| Pages with a control under 24 px | 20 | 9 |

The first audit measured only the dark theme, which is the default. The nine pages left have small radio buttons and checkboxes whose whole row can be tapped, and one link inside a sentence.

**Light theme colours.** Secondary text, green text and the status colours are one step darker. The green button keeps the brand colour `#059669`. White text on it has a contrast of 3.8 to 1, and the standard asks for 4.5. The palette's hover green `#047857` would reach 5.5. That changes a brand colour, so it needs a decision.
