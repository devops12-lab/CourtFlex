# Components

Shared components are used almost everywhere. There is no case for a redesign.

| Kind | Shared | Hand-written |
|---|---|---|
| Buttons | 650 | 213 |
| Text inputs | 252 | 78 |
| Dropdowns | 140 | 5 |
| Loading placeholders | 254 | 44 |
| Dialogs and sheets | 113 | 0 |

Counts are places in the code. Many hand-written buttons are deliberate (tabs, cards, map pins), so the count is an upper limit.

**Proposal:** no separate consolidation project. Fix colours and spacing in the shared parts (A-13, A-14), and replace a hand-written control only when its page is being changed anyway.
