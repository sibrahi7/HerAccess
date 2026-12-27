# Install the database-connected HerAccess website

The student page saves reports to Supabase. The staff page requires approved email-code sign-in and loads the same saved reports. Restocks and issue resolutions are saved independently. These screens do not serve a demo or local-only preview.

## 1. Extract this update

Download the ZIP and double-click it in Finder. The folder should be `Downloads/HerAccess-connected`.

## 2. Install into your existing project

In the VS Code terminal, press **Control+C** once to stop the current Vite server. Paste:

```bash
node "$HOME/Downloads/HerAccess-connected/install.mjs" "$HOME/Downloads/herAccess 2"
```

This checks the folder, backs up your existing source and local configuration outside Git, creates a feature branch, copies the update, fixes the connection settings and runs verification. It keeps your Git history and unrelated environment settings. It sends no emails, creates no report, applies no hosted database migration and does not push to GitHub.

The checks should finish with **145 app tests**, **5 installer tests**, a successful type check/build and **59 locations loaded**. If any command fails, stop and share its error text. Do not continue to an old server tab.

If the downloaded folder has a different name, use its actual path. This finds it:

```bash
find "$HOME/Downloads" -name "HerAccess-connected*" -print
```

## 3. Start the connected website

```bash
cd "$HOME/Downloads/herAccess 2" && npm run dev
```

Use the **Local URL printed by this new Vite process**. It may differ from the address in an old browser tab. Add `/staff` to that URL. It must show **Staff sign in**, not Demo access.

Use your own approved EMU inbox to request a code. Enter the code in the website. Inbox delivery has not yet been verified; a successful connection check does not test Gmail SMTP credentials. Do not share your code or password in chat.

On `/`, a successful submission says **Your report was saved**. On `/staff`, use **Refresh updates** to see the saved report. Refreshing the browser keeps reports and staff confirmations. Submit a truthful report for the exact location; test-only activity should use a clearly identified test station/project rather than inventing events at a real restroom.

WRC refill notifications, weekly summaries and backup jobs remain off. The connected project is currently `heraccess-dev`; it contains persisted records. Hosting, the permanent WRC inbox, missing room details/coordinates and the production handoff are separate remaining checks before a campus launch.

## Save to GitHub after reviewing

In a new VS Code terminal:

```bash
cd "$HOME/Downloads/herAccess 2" &&
git add src docs scripts supabase package.json package-lock.json .env.example .gitignore README.md eslint.config.js &&
git commit -m "Connect student reports and protected WRC dashboard to database" &&
git push -u origin HEAD
```

Keep `.env.local` out of Git. The supplied publishable key is client-safe; SMTP credentials are never included in this update.

## Backup location

The installer prints the exact backup folder under `~/Library/Application Support/HerAccess/backups/`. It keeps old source and any existing `.env.local` there. Keep that backup private. No backup files are uploaded or committed automatically.
