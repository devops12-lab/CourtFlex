# Performance baseline

Measured on this laptop, production builds, PHP's built-in server, one page at a time. Use it to compare before and after, not as real-user speed.

| Page | Width | Main content (LCP) | Layout shift (CLS) | API calls | Needed |
|---|---|---|---|---|---|
| Landing, first visit | 390 | 2.1 s | 0.00 | 6 | 6 |
| Courts | 390 | 1.3 s | 0.00 | 3 | 3 |
| Court | 390 | 1.4 s | 0.03 | 4 | 4 |
| Venue | 390 | 0.6 s | **0.32** | 4 | 4 |
| Session | 390 | 0.8 s | 0.00 | 3 | 3 |
| Feed | 390 | 0.6 s | **0.20** | 3 | 3 |
| Player home | 390 | 1.3 s | 0.00 | **38** | about 14 |
| Player matches | 390 | 0.8 s | 0.00 | **21** | about 9 |
| Owner, Today | 1280 | 1.3 s | 0.04 | **35** | about 13 |
| Owner, Staff | 1280 | 0.7 s | 0.03 | **26** | about 10 |

Targets: LCP 2.5 s, CLS 0.1. INP was not measured. With four browsers at once, LCP rose to a 2.1 s median and 5.9 s for the slowest 5%, which shows how much the extra calls cost under load.

## Download size (compressed)

| App | First load | Split by page |
|---|---|---|
| Player | 285 kB | Yes, 132 files. The map loads only when needed |
| Owner, staff | 462 kB | No |
| Admin | 324 kB | Main file only measured |

The logo ships as a 244 kB PNG although 72 kB WebP versions exist.

## API

Median 91 ms, slowest 5% 341 ms, measured with an empty cache.
