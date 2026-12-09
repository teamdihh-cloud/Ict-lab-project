# ZOR Fitness: gym website and management system

A public website for ZOR Fitness (F-8 Markaz, Islamabad), a sign-up flow, and three role-based dashboards: admin, staff and member.

| Page | File |
| --- | --- |
| Public home page | `Main.dc.html` |
| Log in (pick a role) | `Login.dc.html` |
| Member sign-up | `Signup.dc.html` |
| Admin dashboard | `Admin.dc.html` |
| Staff dashboard | `Staff.dc.html` |
| Member dashboard | `Member.dc.html` |

## Running it

The pages need a local web server, because some browsers block their scripts when a file is opened directly:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000/Main.dc.html>.

`_runtime/` holds what renders the pages in a browser. `assets/` holds the photos and logos. `canvas.json` describes the design canvas the pages were exported from.

## Design system

The look comes from two places: the gold eagle crest in the logo, and the gym floor itself.

- **Colour.** Graphite `#1C1D1F` for the base, chalk `#E6E5DF` for light sections, and brass `#C9A45C` taken from the crest as the single accent. Status and category colours are the standard bumper-plate colours: red `#D9473C`, yellow `#E6B93B`, blue `#4A86CF`, green `#45A866`. They mark class types on the timetable and fee status in the dashboards (green paid, yellow due soon, red overdue).
- **Type.** Big Shoulders Display, a condensed industrial face, for headlines and big numbers. Archivo for everything else.
- **Motion.** One entrance on the hero, and nothing else that moves unless someone acts. `prefers-reduced-motion` turns it off.

## What the redesign fixed

**Brand and visual**
- The green accent clashed with the gold crest logo. The accent is now brass from the logo itself.
- Montserrat in heavy all caps was used for everything, so nothing stood out. Headlines and numerals now use a condensed display face, and body text uses a readable sans.
- Tracked all-caps labels ("ADMIN PANEL", "GYM", "FOLLOW"), headlines with one word coloured differently, and "A · B · C" meta strings are gone.
- Decorative icon tiles on the admin KPI cards, pulsing "defaulter" badges, bouncy button hovers, and fade-ups on every section were removed.

**Bugs**
- Footer links were `#1C2027` on `#08090B`, so they were invisible.
- On the home page, every section below the prices loaded invisible and depended on scroll-driven animation to appear.
- The login button read "Log in asmember" because a space was lost in the template.
- Input focus made the border *darker* than its resting state.
- The member's "Contact trainer" WhatsApp message greeted "Sana" when the trainer is Salsa.
- The staff schedule listed "5:30" and "7:00" with no AM or PM, after an 11:00 AM session.
- The member weight chart promised value labels that never rendered.
- "Watch the gym tour" linked to a section that has no video. It is now "Book a free session" on WhatsApp.

**Layout and usability**
- The phone layout had no navigation at all. Section links now scroll across under the header.
- The prices table was squeezed into a 760 px-wide row on phones. It is now three plan columns that stack.
- The timetable always opened on Tuesday. It now opens on today, in Islamabad time, with today marked.
- The hero shows live "Open now / Closed" status and ladies-only hours, worked out from the gym's opening hours.
- On sign-up, the submit button sat in a sidebar far from the terms checkbox, and the form could be submitted without agreeing. The form is now numbered steps (details, plan, trainer) and checks the terms box before submitting.
- On phones, dashboard sidebars filled the whole first screen. They now collapse into a sticky horizontal tab bar.
- Attendance calendars used square cells that grew to about 70 px tall. They are now a compact 40 px.
- Wording is in sentence case and plain: "Log out", "Mark as paid", "Message the front desk".
