# Youth Bridge platform

> **Putting it online? Follow [DEPLOY.md](DEPLOY.md).** The rest of this file is about running it on your own computer.

Student app, website, host family portal, coordinator / safeguarding / admin dashboards, SOS alerts, Bri AI assistant and offline English-French lessons, running on your own computer.

**On your own computer, no packages are needed.** The only thing you install is Node.js. (Online, the hosting service installs the database driver for you.) The data is stored in simple files inside the `data` folder, so you can test everything before connecting a real database.

---

## Quick start on Windows

1. **Install Node.js** (one time). Go to https://nodejs.org, download the **LTS** version, run the installer and accept the defaults. Restart your computer if the installer asks.
2. **Unzip** this folder somewhere easy, for example `C:\YouthBridge`. (Right-click the ZIP, then *Extract All*.)
3. **Double-click `start.bat`.**
   - The first time, it creates demo accounts and data automatically.
   - A black window stays open while the server runs. Your browser opens at **http://localhost:3000**.
4. To stop, close the black window or press `Ctrl+C`.

### Or use PowerShell / Command Prompt

```
cd C:\YouthBridge
npm run seed      (first time only: creates demo data)
npm start
```
Then open http://localhost:3000

---

## Pages

| Address | What it is |
|---|---|
| http://localhost:3000/ | Public website (English / French) with the Bri chat bubble |
| http://localhost:3000/login/ | Sign in, student registration, host family registration |
| http://localhost:3000/app/ | Student app (installable as a phone app) |
| http://localhost:3000/portal/ | Coordinator, safeguarding, administrator, host family and funder screens |

Signing in sends each person to the right place for their role.

## Demo accounts

Password for **all** demo accounts: `Demo-Pass-2026!`

| Role | Email | What to try |
|---|---|---|
| Student | `amara@youthbridge.local` | Check-in, lessons, Bri, SOS, schedule, profile |
| Host family | `host1@youthbridge.local` | Host profile, student contact, accommodation, chat |
| Coordinator (Côte d'Ivoire) | `coord.ci@youthbridge.local` | Check-ins, live SOS popup, activities, approvals |
| Coordinator (Liberia / Ghana / Sierra Leone / Benin) | `coord.lr@` / `coord.gh@` / `coord.sl@` / `coord.bj@youthbridge.local` | Same, scoped to their country |
| Safeguarding lead | `safeguarding@youthbridge.local` | SOS cases, incidents, concerns |
| Administrator | `admin@youthbridge.local` | Students, schools, programmes, reports (CSV), audit log, interest list |
| Funder | `funder@youthbridge.local` | Anonymous totals only |

New registrations start as **pending** and must be approved by a coordinator or administrator before they can sign in. To change the demo password, set `DEMO_PASSWORD` in `.env` before seeding.

## A 5-minute test tour

1. Open the **student app** in one browser window, signed in as `amara@...`.
2. Open a **second browser** (or a private window) and sign in as `coord.ci@...`, then open the SOS / Overview screen.
3. In the student app, tap **Help**, then **SOS**, and send an alert. The coordinator screen shows it instantly with a pop-up. Acknowledge it and the student sees the reply.
4. In the student app, do a **check-in** and finish a **lesson**. Watch it appear on the coordinator dashboard.
5. **Offline test:** open the student app once with internet, then in your browser's developer tools (F12, Network tab) tick *Offline* and reload. The app and downloaded lessons still work. Progress syncs when you go back online.
6. Sign in as `admin@...` and download a report.

## Bri (AI assistant)

Out of the box Bri answers from a built-in English-French phrasebook and routes any safety message to the SOS button. For live AI answers:

1. Copy `.env.example` to `.env` (same folder).
2. Remove the `#` before `ANTHROPIC_API_KEY=` and paste your key.
3. Restart the server.

## SOS notifications

SOS alerts always appear live on the host-country coordinator and safeguarding lead screens, escalate automatically after `SOS_ESCALATE_MINUTES` (default 3), and are written to the audit log. To also reach phones, set `SOS_WEBHOOK_URL` and/or the Twilio settings in `.env`. These are untested here without your own accounts.

## Language modules and offline learning

Lessons live in `lib/lessons.data.js` (4 units, 8 lessons, English and French). The student app downloads them to the device and works offline; the service worker is `public/sw.js`. Edit that one data file to add lessons.

## Useful commands

| Command | Does |
|---|---|
| `npm start` (or `start.bat`) | Run the server |
| `npm run seed` | Create demo data if none exists |
| `npm run reseed` (or `reset-demo-data.bat`) | **Erase** all data and recreate demo data |
| `npm test` (or `run-tests.bat`) | Run the 58 automatic checks (uses a temporary data folder) |

## Project layout

```
server.js            Web server and all API routes
lib/store.js         Data storage (files on your computer, PostgreSQL online)
lib/auth.js          Passwords, sessions, rate limiting
lib/bri.js           Bri assistant (AI + offline mode)
lib/notify.js        SOS webhook / SMS
lib/lessons.data.js  English-French lessons
scripts/seed.js      Demo data and accounts
scripts/smoke-test.js  Automatic tests
scripts/online-test.js  Tests with a real database
render.yaml          Hosting setup
public/              Website, login, student app, portal, images, service worker
data/                Created data files (ignored by git)
.env.example         Optional settings
```

## Troubleshooting

- **"node is not recognized"**: Node.js is not installed, or you need to close and reopen the window after installing.
- **Port 3000 already in use**: set `PORT=3001` in `.env`, then use http://localhost:3001.
- **Windows Firewall prompt**: *Allow* for private networks. To test on your phone, join the same Wi-Fi and open `http://<your-PC-IP>:3000`. The phone app install and offline mode need HTTPS, which `localhost` gives you only on the PC.
- **Forgot something / want a clean start**: run `reset-demo-data.bat`.

## Before real students depend on it (do not skip)

The online version uses a real database, HTTPS, secure cookies and its own administrator, with no demo accounts. These steps still need people:

- Get a legal and child-protection review, including parental consent and data-protection law in each country.
- Have the safeguarding team review and approve `public/policies/index.html` (Code of Conduct and privacy notice, English and French).
- Move to paid, always-on hosting, set up SOS text messages, and test them with the safeguarding team. Then set `TRIAL_MODE=false`.
- Never store ID numbers, card numbers or other highly sensitive data in this system.
