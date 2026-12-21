# Line Reading Mode: Technical PRD

| Field | Value |
|---|---|
| Document type | Technical PRD |
| Status | Draft |
| Version | 0.1 |
| Product owner | To be assigned |
| Tech lead | To be assigned |
| Target release | To be decided |
| Last updated | 2026-12-21 |

> **Summary.** Reading a long page at normal text size makes users squint and lose their place. Line reading mode is turned on with a keyboard shortcut and enlarges one line at a time while the rest of the page stays dimmed around it. The up and down arrow keys move the enlarged line through the page, and the page scrolls to follow. Success means a user can read a whole document from the keyboard, without skipping a line and without leaning in to see the text.

## 1. Problem statement

**Who has the problem.** People who read long documents in the browser reader, especially those with tired eyes, mild low vision, small screens or high resolution displays.

**What it costs them today**

- Small text over a long page causes squinting and eye strain.
- The eye can land on the wrong line when it returns to the left edge, so lines get skipped or read twice.
- Zooming the whole page enlarges everything. Less text fits on screen, and it does not mark the current line.
- Free scrolling moves the text by an arbitrary distance, so the reader must find their place again.

**Evidence.** This PRD comes from one direct user request. No survey, ticket or usage data has been collected, so the size of the problem is an assumption. The reader trial in phase 3 tests whether the mode is more comfortable for five people. It does not measure how common the problem is.

## 2. Goals and success metrics

| Goal | Metric | Baseline | Target |
|---|---|---|---|
| Make each line easy to see | Size of the focused line relative to normal text | 1.0x | 1.8x by default, adjustable from 1.4x to 3.0x |
| Let users read a full page by keyboard | Test documents readable from first to last line with arrow keys only | Not supported | 100% |
| Never lose or skip content | Lines skipped or repeated in one pass through the test documents | Not measured | 0 |
| Keep movement instant | Time from key press to the next line being focused, p95 | Not applicable | Under 50 ms |
| Reduce eye strain | Test readers who rate the mode more comfortable than normal view | Not measured | At least 4 of 5 |

## 3. Scope

**In scope**

- A keyboard shortcut, `Shift+R`, that turns the mode on and off, plus `Esc` to leave.
- A visible toolbar button for users who do not know the shortcut.
- An enlarged focused line with surrounding text dimmed.
- Line by line movement with the up and down arrows, with the page scrolling to follow.
- Jumping to the first or last line with `Home` and `End`.
- Adjustable magnification, remembered in the browser.
- Sensible stops for headings, lists, tables, code blocks, images and diagrams.
- Light and dark themes, and reduced motion.

**Out of scope**

- Text to speech.
- Automatic timed scrolling.
- Word by word reading.
- Touch gestures and mobile layouts.
- User defined shortcuts.
- Syncing preferences between devices or browsers.

## 4. Personas and user stories

| ID | As a | I want to | So that | Priority |
|---|---|---|---|---|
| US-1 | Reader of long documents | Enter reading mode with a keyboard shortcut | I can start without hunting through menus | Must |
| US-2 | Reader with tired eyes | See the current line enlarged | I can read without squinting | Must |
| US-3 | Keyboard user | Move one line at a time with the arrow keys | I never lose my place | Must |
| US-4 | Reader | Leave the mode and stay where I was | I can continue in normal view | Must |
| US-5 | Reader with low vision | Change the magnification | The text suits my eyesight | Should |
| US-6 | Reader of technical documents | Step through tables, code and diagrams | I can read the whole page, not just paragraphs | Must |
| US-7 | New user | Find the mode and its keys on screen | I can use it without reading a manual | Should |

## 5. User flow

```mermaid
flowchart TD
  A[User is reading a document] --> B[Presses Shift+R]
  B --> C{Typing in a field or dialog open?}
  C -->|Yes| D[Shortcut is ignored]
  D --> A
  C -->|No| E{Readable lines found?}
  E -->|No| F[Show message: nothing to read here]
  F --> A
  E -->|Yes| G[Enlarge the first fully visible line and dim the rest]
  G --> H{Which key?}
  H -->|Down arrow| I[Focus next line and scroll]
  H -->|Up arrow| J[Focus previous line and scroll]
  H -->|Home or End| M[Focus first or last line and scroll]
  H -->|Plus or minus| K[Change magnification and remeasure lines]
  I --> H
  J --> H
  M --> H
  K --> H
  H -->|Esc or Shift+R| L[Return to normal view at the same line]
```

## 6. Functional requirements

| ID | Requirement | Story | Acceptance criteria |
|---|---|---|---|
| FR-1 | The system must toggle reading mode with `Shift+R` and a toolbar button | US-1, US-7 | Given a document is open, when the user presses `Shift+R` or clicks the button, then reading mode turns on, and doing it again turns it off |
| FR-2 | The system must ignore the shortcut while the user is typing or a dialog is open | US-1 | Given focus is in a text field, when the user presses `Shift+R`, then the letter is typed and the mode does not change |
| FR-3 | The system must start at the reader's current place | US-1 | Given the user has scrolled partway down, when the mode starts, then the first fully visible line is chosen before the column narrows, and the line holding the start of that text is focused afterwards |
| FR-4 | The system must enlarge the focused line and dim the others | US-2 | Given the mode is on, when a line is focused, then it appears at the chosen magnification and all other content is dimmed. Diagrams and images are the exception: they are scaled to fit the window instead |
| FR-5 | The enlarged line must fit the window | US-2 | Given any allowed magnification, when a text line is focused, then none of it is clipped and no sideways scrolling is needed |
| FR-6 | The arrow keys must move exactly one line | US-3 | Given line 10 is focused, when the user presses down, then line 11 is focused, and when the user presses up, then line 10 is focused again |
| FR-7 | The page must scroll to follow the focused line | US-3 | Given the mode is on, when focus moves, then the focused line stays near the vertical centre, except near the page ends |
| FR-8 | Movement must stop at the document ends | US-3 | Given the last line is focused, when the user presses down, then focus stays there and an "End of document" hint appears |
| FR-9 | Non-paragraph content must have defined stops | US-6 | Given a document with tables, code and diagrams, when the user steps through it, then each item follows the stop rules below and none is skipped |
| FR-10 | The user must be able to change magnification | US-5 | Given the mode is on, when the user presses `+` or `-`, then magnification changes by 0.2x within 1.4x to 3.0x and the same text stays focused |
| FR-11 | The chosen magnification must be remembered | US-5 | Given the user chose 2.2x, when they reload and re-enter the mode, then 2.2x is used |
| FR-12 | Leaving must keep the reader's place | US-4 | Given a line is focused, when the user presses `Esc`, then normal view returns with that line visible |
| FR-13 | Lines must be remeasured when the layout changes | US-3 | Given the mode is on, when the window, font, or content changes, then lines are measured again and the same text, table row, code line or media item stays focused |
| FR-14 | A short key hint must appear on entry | US-7 | Given the user enters the mode, when it opens, then a hint lists the arrow, `Home` and `End`, zoom and exit keys and fades after 4 seconds |
| FR-15 | `Home` and `End` must jump to the first and last line | US-3 | Given any line is focused, when the user presses `Home`, then the first line is focused, and when the user presses `End`, then the last line is focused |

### What counts as a line

A line is one visual row of text as it wraps on screen, not a sentence or a paragraph. If the column becomes narrower, the same paragraph has more lines.

| Content | Stop rule |
|---|---|
| Paragraph, heading, list item, quote | One stop per sentence, shown whole and wrapped, so one key press finishes it. A sentence longer than 6 visual rows is split at a row end |
| Table | One stop for the whole table, shown together and scaled down to fit the window but never below normal text size. A table too tall for that gets one stop per row, shown with its column headers |
| Code block | One stop per source line, wrapped if it is too wide |
| Diagram or image | One stop for the whole item, scaled to fit the window |
| Horizontal rule or empty space | Skipped |

### Keyboard map

| Key | Action in reading mode |
|---|---|
| `Down` | Next line |
| `Up` | Previous line |
| `Home` / `End` | First or last line |
| `+` / `-` | Larger or smaller |
| `Esc` or `Shift+R` | Leave reading mode |

### How a line can grow and still fit

Doubling a line that already fills the column makes it twice as wide, which could run off the screen. To prevent this, reading mode first narrows the text column so that:

`column width × magnification ≤ available window width`

For example, with 1200 px available and 2.0x magnification, the column can be at most 600 px wide. The text wraps to 600 px, lines are measured, and the focused line is drawn at 1200 px. This is why changing magnification also changes where lines break.

## 7. Non-functional requirements

| ID | Category | Requirement | Target |
|---|---|---|---|
| NFR-1 | Performance | Moving between lines feels instant | p95 under 50 ms from key press to focus |
| NFR-2 | Performance | Entering the mode is quick on long pages | Under 300 ms for a 10,000 word document |
| NFR-3 | Performance | Holding an arrow key stays controlled | At most one move per animation frame, with no movement after release |
| NFR-4 | Availability | The mode works without a network connection once the document has loaded | No network requests |
| NFR-5 | Security | Document text is not inserted as raw HTML | Enlarged content reuses already rendered, sanitised elements |
| NFR-6 | Privacy | Reading behaviour stays on the device | No data sent |
| NFR-7 | Accessibility | Text contrast stays readable | Focused line at least 7:1, hint text at least 4.5:1 |
| NFR-8 | Accessibility | Reduced motion is respected | No animated scrolling or scaling when the system setting is on |
| NFR-9 | Accessibility | Screen readers keep the original document structure | Any visual copy is hidden from assistive technology, and mode changes are announced once |
| NFR-10 | Compliance | The feature meets the accessibility standard | WCAG 2.2 AA for new controls |

## 8. Data schema

Only `READING_PREFERENCE` is saved, in browser local storage. The other two entities exist in memory while the mode is on. No server database is involved.

```mermaid
erDiagram
  READING_PREFERENCE ||--o{ READING_SESSION : configures
  READING_SESSION ||--|{ LINE_STOP : contains
  READING_PREFERENCE {
    int version
    float magnification
  }
  READING_SESSION {
    string documentId
    int activeIndex
    float columnWidth
  }
  LINE_STOP {
    int index PK
    string kind
    int blockIndex
    int itemIndex
    int startOffset
    int endOffset
    float top
    float height
  }
```

### READING_PREFERENCE

| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| version | integer | Yes | Currently 1 | Format version of the saved value |
| magnification | number | Yes | 1.4 to 3.0, step 0.2, default 1.8 | Size of the focused line relative to normal text |

### READING_SESSION

| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| documentId | string | Yes | Must match the open document | Document being read |
| activeIndex | integer | Yes | 0 to the number of stops minus 1 | Currently focused stop |
| columnWidth | number | Yes | Greater than 0 | Column width in pixels used to wrap text |

### LINE_STOP

| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| index | integer | Yes | Unique, in reading order | Position in the list of stops |
| kind | string | Yes | `text`, `table`, `tableRow`, `codeLine` or `media` | Decides how the stop is enlarged |
| blockIndex | integer | Yes | 0 or greater | Document block that holds the stop |
| itemIndex | integer | No | Table row and code line stops only, 0 or greater | Table row or source line number within the block |
| startOffset | integer | No | Text stops only | First character within the block |
| endOffset | integer | No | Text stops only, greater than startOffset | End of the text range within the block |
| top | number | Yes | 0 or greater | Vertical position in the document, in pixels |
| height | number | Yes | Greater than 0 | Height before magnification, in pixels |

These fields identify the same content after a rewrap. Text stops use the block and character offset, table rows and code lines use the block and `itemIndex`, and media needs only the block. The line number alone cannot, because line 40 may contain different words at another width.

### Indexes

No database indexes are needed. Stops are kept in an array in reading order. On entry, the starting text is chosen before the column narrows, because narrowing shifts every `top` value. Once the lines are measured, a binary search by block, then by offset or `itemIndex`, finds the stop that holds it.

### Migrations

No migration is needed for the first release. If the saved preference is missing, unreadable or out of range, the default of 1.8x is used.

## 9. API design

Not applicable: reading mode works on a document already loaded in the browser and saves its one preference locally, so it adds or changes no endpoints.

## 10. Error model

Not applicable: with no API endpoints there are no HTTP errors, and local failures are handled by the fallbacks in sections 5, 8 and 11.

## 11. Key sequences

### Entering reading mode

```mermaid
sequenceDiagram
  actor User
  participant Reader as Document reader
  participant Mode as Reading mode
  participant Store as Local storage
  participant Page as Rendered page
  User->>Reader: Press Shift+R
  Reader->>Reader: Check focus is not in a field or dialog
  Reader->>Mode: Start
  Mode->>Store: Read magnification
  alt Valid value
    Store-->>Mode: Saved magnification
  else Missing, invalid or blocked
    Store-->>Mode: Nothing usable
    Mode->>Mode: Use 1.8x
  end
  Mode->>Page: Find the first fully visible line
  Page-->>Mode: Its block and offset or item index
  Mode->>Page: Narrow the column
  Mode->>Page: Measure lines
  Page-->>Mode: Line positions
  alt Lines found
    Mode->>Mode: Find the stop holding the saved position
    Mode->>Page: Dim page and enlarge that line
    Page-->>User: Focused line and key hint
  else No lines found
    Mode->>Page: Restore normal layout
    Page-->>User: Nothing to read here
  end
```

### Moving to the next line

```mermaid
sequenceDiagram
  actor User
  participant Mode as Reading mode
  participant Page as Rendered page
  User->>Mode: Press Down
  Mode->>Mode: Prevent the browser's normal scroll
  alt Another line exists
    Mode->>Mode: Increase active index by 1
    Mode->>Page: Enlarge the new line
    Mode->>Page: Scroll it towards the centre
    Page-->>User: Next line in focus
  else Already at the last line
    Mode-->>User: End of document hint
  end
```

### Keeping the place when the layout changes

```mermaid
sequenceDiagram
  participant Page as Rendered page
  participant Mode as Reading mode
  Page->>Mode: Size, font or content changed
  Mode->>Mode: Save active block and its offset or item index
  Mode->>Page: Set column width and measure lines again
  Page-->>Mode: New line positions
  Mode->>Mode: Find the stop holding the saved position
  Mode->>Page: Focus that stop, or the nearest one if the content is gone
```

## 12. Security and privacy

- **Authorization.** There are no new roles or permissions. Anyone who can open the document can use the mode.
- **Personal data.** None is collected. The saved preference holds only a version number and a magnification value.
- **Content safety.** The mode reuses rendered content and does not parse the document again, so it adds no new route for script injection.
- **Audit logging.** Not needed, because the mode does not change documents or access.
- **Retention.** The preference stays until the user clears browser storage. Session data and line positions are discarded on exit.

## 13. Analytics and telemetry

These are local diagnostic events for development and testing. They are never sent over the network and never contain document text. Comfort is measured through reader feedback instead.

| Event | Trigger | Properties |
|---|---|---|
| reading_mode_entered | The first line is focused after entry | durationMs, stopCount, magnification |
| reading_line_moved | A new line is focused | durationMs, fromIndex, toIndex, kind |
| reading_mode_remeasured | Lines are measured again | durationMs, reason, stopCount |
| reading_mode_exited | The user leaves the mode | lastIndex, stopCount |

## 14. Rollout plan

| Phase | Work | Ready to move on when |
|---|---|---|
| 1. Prototype | Paragraphs, headings and lists, with entry, arrows and exit | One long document reads from start to end with no skipped lines |
| 2. Full content | Tables, code, images, diagrams, `Home` and `End`, magnification, remeasuring, toolbar button and key hint | All functional requirements pass |
| 3. Reader trial | Five people each read a long document in both views | At least 4 of 5 find it more comfortable |
| 4. Release | Documentation and final accessibility and performance checks | Accessibility and performance targets pass |

**Testing.** Unit tests cover grouping text into lines, movement limits, preference validation and restoring position. Browser tests are also required, because simulated test pages do not calculate real line wrapping.

**Feature flag.** Phases 1 to 3 sit behind a build-time flag that is off by default. Remove it at release.

**Migration and backfill.** None. Existing documents work unchanged.

**Rollback.** Turn the flag off, or revert the change after release. Any preference left in local storage is harmless.

## 15. Dependencies, risks and open questions

| Item | Type | Owner | Status |
|---|---|---|---|
| Browser support for measuring wrapped text through the Range API | Dependency | Tech lead | Open |
| Existing reader zoom and font settings, which affect line wrapping | Dependency | Tech lead | Open |
| Lines with mixed fonts, inline code or links may be split wrongly. Group fragments by vertical overlap and test mixed content | Risk | Tech lead | Open |
| Late loading fonts, images or diagrams may move lines. Remeasure when they finish | Risk | Tech lead | Open |
| Narrowing the column may disorient users on entry. Keep the same text focused and test in phase 3 | Risk | Product owner | Open |
| Wide tables may be hard to read when enlarged. Test showing cells as header and value pairs | Risk | Product owner | Open |
| Does `Shift+R` conflict with an existing shortcut or assistive tool? | Question | Tech lead | Open |
| Should selecting text and asking about it work inside the mode, or only after leaving it? | Question | Product owner | Open |
| Is 1.8x the right default? Decide from the reader trial | Question | Product owner | Open |
| Should the neighbouring lines be slightly enlarged to give context? | Question | Product owner | Open |