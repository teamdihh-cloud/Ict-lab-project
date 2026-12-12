# ZOR Fitness: gym website and management system

A public website for ZOR Fitness (F-8 Markaz, Islamabad), member sign-up, and three role-based dashboards (admin, staff and member). All data is stored in Supabase.

| Page | File | Who can open it |
| --- | --- | --- |
| Public home page | `index.html` (`Main.dc.html` redirects here) | Anyone |
| Log in | `login.html` | Anyone |
| Member sign-up | `signup.html` | Anyone |
| Admin dashboard | `admin.html` | Admin only |
| Staff dashboard | `staff.html` | Staff only |
| Member dashboard | `member.html` | Members only |

## Demo accounts

| Role | Email |
| --- | --- |
| Admin (Muhammad Hamza Shahid) | `hamza@gym.com` |
| Staff (Salsa Mirza, trainer) | `salsa@gym.com` |
| Member (Hamza Qureshi) | `hamza@gym.com` |
| Member who is a fee defaulter (Danish Iqbal) | `defaulter@gym.com` |

Ask the project owner for the passwords. Change the admin password under **Settings, Your account** before real use.

## What each role can do

**Admin**
- Add members, with an optional login and first payment. Edit them, record payments, and remove them. Removing a member also deletes their payments, attendance and login.
- Add, edit and remove staff, with an optional staff login. Open and print payslips, and mark salaries paid or unpaid. The admin's own record can't be removed.
- See fee defaulters, send WhatsApp reminders, and mark them as paid.
- Mark members and staff present or absent for any of the last 14 days.
- See monthly and yearly earnings, worked out from recorded payments.
- Change fees, the defaulter grace period and the alert sound, export members as CSV, and change the admin password.

**Staff:** check in, mark today's sessions done, search assigned members, and see their salary and attendance.

**Member:** check in, log workouts and body weight, see attendance history, payments, their plan and trainer, and message the trainer or front desk.

## Online fee payments (JazzCash)

1. In the member dashboard, **Pay online** shows the gym's JazzCash QR code (`assets/jazzcash-qr.png`) and the amount due. The member pays in JazzCash or any bank app, then enters the transaction ID.
2. The payment appears under **Online payments** in the admin dashboard, with a count in the sidebar. It isn't counted as paid yet.
3. The admin finds that transaction ID in the JazzCash app, then clicks **Confirm received**. This records the payment (method JazzCash) and renews the membership from today, like the front desk's "Mark as paid". Or **Reject** it with a reason the member sees.
4. After confirming, a receipt message is ready to send: **Send on WhatsApp** opens WhatsApp with it filled in for the member's number.

Each transaction ID can be used once, and a member can have one payment waiting at a time. The data lives in the `payment_requests` table; `approve_payment_request()` does the confirmation in one step and only works for the admin.

## Fee defaulter alert

A member is a defaulter once their plan has been unpaid for longer than the grace period (30 days by default, set under Settings). When a defaulter comes up, the browser sounds two beeps and the whole screen flashes red twice:
- the admin opens a defaulter's details,
- the admin marks a defaulter present,
- a defaulter opens their own dashboard or checks in.

The beep can be turned off in Settings. The flash always happens. Browsers only play sound after someone has clicked on the page, so the beep on a defaulter's own dashboard can be silent on the first load.

## Backend

- **Database:** Supabase Postgres. The schema, helper functions and Row Level Security policies are in `supabase/migrations/`. Each person can only read or change what their role allows. The database enforces this, not the page.
- **Edge functions** in `supabase/functions/`:
  - `admin-users`: admin only. Creates and deletes member and staff records together with their logins.
  - `signup`: public. Creates a member account that can log in straight away.
- **Frontend:** plain HTML and JavaScript. `js/api.js` holds the Supabase connection and shared helpers. `js/vendor/supabase.js` is the Supabase client library (v2.120.0), bundled so the site doesn't depend on a CDN. `css/app.css` holds the shared styles.

The key in `js/api.js` is Supabase's publishable key, which is meant to be public. The service role key is used only inside the edge functions and is never in the frontend.

To use your own Supabase project, run the migrations, deploy both functions (`signup` with JWT verification off), and put your project URL and publishable key at the top of `js/api.js`.

## Running it

The pages need a web server:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000/>.

`assets/` holds the photos and logos. `_runtime/` and `canvas.json` belonged to the old home page and are no longer used.

## Home page

`index.html` is plain HTML that reads fine without JavaScript. On top of it:

- `js/landing.js`: live open/closed status, the timetable, live prices from the admin's settings, smooth scrolling and all the scroll animation.
- `js/dumbbell.js`: the rotating 3D dumbbell (Three.js), loaded only after the page shows. If WebGL isn't available a photo is shown instead.
- `js/motion.js` and `css/motion.css`: the custom cursor, magnetic buttons and the page-transition curtain, shared with the login and sign-up pages.
- `css/landing.css`: the home page styles.

Libraries: GSAP with ScrollTrigger and SplitText, Lenis for smooth scrolling, and Three.js. They are copied into `js/vendor/` (and Three.js is bundled into `js/dumbbell.js`) so nothing loads from a CDN. The built files are committed, so you only need Node to change them:

```bash
npm install
npm run vendor   # copy GSAP and Lenis into js/vendor
npm run build    # bundle src/dumbbell.js into js/dumbbell.js
```

The custom cursor and magnetic effects only run with a mouse. With `prefers-reduced-motion` set, smooth scrolling, the loader, the cursor and the animations are off and the dumbbell is shown still.

The member quotes in the "From the floor" section are samples. Replace them with real ones before launch.

## Design system

The look comes from two places: the gold eagle crest in the logo, and the gym floor itself.

- **Colour.** Graphite `#1C1D1F` for the base, chalk `#E6E5DF` for light sections, and brass `#C9A45C` taken from the crest as the single accent. Status and category colours are the standard bumper-plate colours: red `#D9473C`, yellow `#E6B93B`, blue `#4A86CF`, green `#45A866`. They mark class types on the timetable and fee status in the dashboards (green paid, yellow due soon, red overdue).
- **Type.** Big Shoulders Display, a condensed industrial face, for headlines and big numbers. Archivo for everything else.
- **Motion.** The home page opens with one orchestrated entrance (the headline rises and the dumbbell scales in), then motion follows the scroll: headings rise line by line, photos open like a shutter, the training cards slide sideways. The dashboards stay calm. `prefers-reduced-motion` turns it all off.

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
- Every dashboard button only changed in-page demo data. They now read and write the database.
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
