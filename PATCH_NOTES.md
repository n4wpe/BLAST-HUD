# BLAST HUD Patch Notes

## 1.0.1

Initial **BLAST HUD** release starting from version `1.0.1`.

- New Features & Improvements
  - *BLAST HUD Rebrand & App Icon*: Updated application branding, browser title, favicon (`public/blast.png` and regenerated multi-size `public/favicon.ico`), desktop window/tray titles, and Windows release installers (`BLAST-HUD-Setup.exe` & `BLAST-HUD-Portable.exe`) to **BLAST HUD**.
  - *Automated GitHub Release Pipeline*: Bumps version automatically on push, builds both `BLAST-HUD-Setup.exe` and `BLAST-HUD-Portable.exe` on Windows, publishes the latest GitHub Release with formatted patch notes, and falls back to a Draft Release if a desktop build fails.
