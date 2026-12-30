# Putting Youth Bridge online for free

You will have two addresses:

| Address | For | Data |
|---|---|---|
| **Your own domain** | The real website, sign-up and sign-in | Real accounts, kept in a database |
| **youth-bridge-demo….onrender.com** | Schools and partners who want to look around | Invented people, erased at every restart |

You need free accounts at **GitHub** (holds the files), **Neon** (database) and **Render** (runs the site).

## 1. Put the files on GitHub
1. Unzip the folder on your computer.
2. At https://github.com/new name the repository `youth-bridge`, choose **Private**, and create it.
3. Click **uploading an existing file**. Open the `YouthBridge` folder, select **everything inside it**, and drag it in. `render.yaml` must be at the top level, not inside another folder.
4. Click **Commit changes**.

Never upload a file called `.env`: it holds passwords.

## 2. Create the database
1. At https://neon.com create a project named `youth-bridge`. Pick a region in Europe (Frankfurt), close to the server.
2. Click **Connect** and copy the address that starts with `postgresql://`. Treat it like a password.

## 3. Start the site
1. At https://render.com sign in with GitHub.
2. Choose **New > Blueprint** and select the `youth-bridge` repository.
3. Fill in the boxes:

| Box | What to enter |
|---|---|
| `DATABASE_URL` | the address from Neon |
| `ADMIN_EMAIL` | your email |
| `ADMIN_PASSWORD` | a new strong password: 10+ characters, letters and numbers |
| `DEMO_PASSWORD` | a **different** password that you will give to partners |

4. Click **Deploy Blueprint** and wait until both services say **Live**.
5. Open the `youth-bridge` address, choose **Log in**, and sign in as the administrator.

## 4. Connect your domain
1. In Render open **youth-bridge > Settings > Custom Domains** and add your domain. Render shows the DNS records it needs.
2. In Aveshost open the DNS settings of your domain and add exactly those records. Remove old `A`, `AAAA` or `CNAME` records for the same name. **Leave `MX` and `TXT` records alone: they run your email.**
3. Back in Render click **Verify**. This can take from a few minutes to a day. HTTPS is set up for you.

## 5. Before you invite people
1. **Schools**: add each school. **Programmes**: add the cohort with its dates.
2. **Users and approvals**: create a second administrator (in case you lose your password), a safeguarding lead and one coordinator per country.
3. Register one test student yourself, approve it, sign in with it on a phone, and try SOS while a coordinator is signed in.
4. Suspend and delete that test student.

**Who does what:** students and host families register themselves and wait for approval. Partners get a *Funder or partner* account (totals only) or the demo. School staff can explore the demo.

## Good to know
- **It sleeps.** On the free plan the site stops after 15 minutes without visitors. The next visit takes about a minute.
- **Do not rely on SOS during the trial.** Asleep, the server cannot escalate an alert, and text messages are not set up. The app says so on screen. Move `youth-bridge` to a paid plan before anyone depends on it.
- **Run one copy only.** Never raise the number of instances above 1.
- **Update the site when it is quiet**, not while people are signing up.
- **Bri** answers from a built-in list. For live AI answers add `ANTHROPIC_API_KEY` in Render under **Environment** (paid by use).

## If something goes wrong
Open the service in Render and read **Logs**. The server says in plain words what is missing, for example `DATABASE_URL is missing`.
