# StageX Broadcast HUD & Tournament Manager

I made this HUD using Google AI Studio to replicate the ESL-2022 era HUD, the closest I can. (I miss it so much)

Run `build.bat` to build the HUD, it will print out the links for you to open the HUD.
(i.e HUD manager: `http://localhost:3000/match`)
Run `launch.bat` to launch it up when you have already built the HUD using `build.bat`.
GLHF!

---

## Key URLs

| Route | Purpose |
| :--- | :--- |
| `http://localhost:3000/hud?obs=true` | Transparent `1920×1080` OBS Browser Source |
| `http://localhost:3000/minimap?obs=true` | Standalone transparent live radar source for OBS |
| `http://localhost:3000/live` | Live GSI Roster Monitor & click-to-spectate POV slots |
| `http://localhost:3000/match` | Match Setup, Team Assignment & Live Map Veto |
| `http://localhost:3000/teams` / `/players` | Team & Player Manager (SteamID64 hydration, avatars, roles) |
| `http://localhost:3000/settings` | HUD Display, OBS & GSI Setup, Killfeed, Diagnostics |

---

## Environment Configuration (`.env`)

Copy `.env.example` to `.env` in the project root if you want to customize any optional keys (`STAGEX_UPLOADS_DIR` is auto-filled to `./uploads`):

```env
# Server Port & Storage (STAGEX_UPLOADS_DIR auto-fills to ./uploads)
PORT=3000
STAGEX_UPLOADS_DIR="./uploads"

# Optional GSI Auth Token (leave blank for local-only broadcasts)
STAGEX_GSI_TOKEN=""

# Optional Integrations
STEAM_API_KEY=""
POOF_API_KEY=""
```

> **Tip:** Your local **CS2** and **CS:GO Legacy** `cfg` folders are per-user machine settings — you never need to put them in `.env`. Open the **Settings** tab (`http://localhost:3000/settings`) to configure GSI and OBS.

---

## Step 1: Game State Integration (GSI) Setup

1. Open **Settings → GSI, OBS & API Keys** (or click **Download GSI Config (.cfg)** in the Director top bar) to download `gamestate_integration_stagex.cfg`.
2. Copy `gamestate_integration_stagex.cfg` into your game's `cfg` folder:
   - **Counter-Strike 2 (CS2):**
     `...\Steam\steamapps\common\Counter-Strike Global Offensive\game\csgo\cfg\gamestate_integration_stagex.cfg`
   - **CS:GO Legacy:**
     `...\Steam\steamapps\common\Counter-Strike Global Offensive\csgo\cfg\gamestate_integration_stagex.cfg`
3. Restart CS2 / CS:GO Legacy. Telemetry streams automatically to `POST http://127.0.0.1:3000/gsi`.

---

## Step 2: Smart Observer & `F11` Command Bridge

StageX includes a built-in **Smart Observer** (inspired by automated esports observer engines) with **Off**, **Suggest**, and **Auto-Switch** modes, **Cinematic Freezetime** cameras, and a live **Camera & Replay Deck**.

### How the Local `F11` Command Bridge Works
1. Open **Settings → Game Paths & F11 Bridge** (or **Director → Smart Observer**) and click **Download `hud_bridge.cfg`**.
2. Place `hud_bridge.cfg` inside your game's `cfg` folder:
   - **CS2:** `...\Counter-Strike Global Offensive\game\csgo\cfg\hud_bridge.cfg`
   - **CS:GO Legacy:** `...\Counter-Strike Global Offensive\csgo\cfg\hud_bridge.cfg`
3. In **Settings → Game Paths & F11 Bridge**, specify your **CS2 `cfg` Directory** and/or **CS:GO Legacy `cfg` Directory** by typing the path or clicking **Browse…** to select the folder on your computer (Windows default Steam folders are auto-detected).
4. In CS2 / CS:GO console, run once per session:
   ```cfg
   exec hud_bridge
   ```
   This binds `F11` to `exec dynamic_cmd`, disables built-in `spec_autodirector 0`, and enables smooth observer interpolation (`cl_obs_interp_enable 1`).
5. Whenever Smart Observer or an operator triggers a command (e.g., `spec_player 3`, `spec_mode 4`, `demo_timescale 0.5`, or a freezetime `spec_goto` angle), the frontend sends:
   ```http
   POST http://localhost:3000/command
   Content-Type: application/json

   { "cmd": "spec_player 3" }
   ```
6. The local StageX backend validates the command against the spectator/demo allowlist, writes it into `dynamic_cmd.cfg` inside the active game's `cfg` folder (`Auto (Follow GSI)`, `CS2`, `CS:GO Legacy`, or `Both`), and simulates a hardware-scancode `F11` keypress so the game executes it immediately.

### Smart Observer Modes & Features
- **Suggest Mode:** Scores every alive player in real time from GSI telemetry (active bomb defuse/plant interrupts, 3D enemy proximity & crosshair aim alignment, `1vX` clutches, multi-kill streaks, AWP holds, post-plant retakes) and highlights the #1 recommended POV without taking over the camera.
- **Auto-Switch Mode:** Automatically dispatches `spec_player <slot>` with broadcast-safe hysteresis (minimum hold time, score margin, brief death-linger delay, emergency bomb interrupts, and automatic pause when a human observer manually changes POV).
- **Cinematic Freezetime:** Triggers curated map-specific `spec_mode 6; spec_goto ...` overview angles during freezetime across all 11 maps and automatically cuts back to first-person POV (`spec_mode 4; spec_player <slot>`) right before the round goes live.
- **Camera & Replay Deck:** Instant buttons for `spec_mode 4/5/6`, X-Ray toggle, `cl_draw_only_deathnotices 1`, `demo_timescale` (`0.25x`–`2x`), `demo_togglepause`, and a direct console input with live dispatch logs.
- **Allowlisted Commands Only:** `POST /command` restricts execution strictly to safe spectator, camera, replay, and broadcast HUD commands (`spec_*`, `demo_*`, `cl_draw_only_deathnotices`, `cl_drawhud`, `cl_obs_interp_*`, `tv_nochat`, `echo`) and confines file writes strictly to `dynamic_cmd.cfg`.

---

## OBS Studio Setup

1. Add a **Browser Source** pointing to `http://localhost:3000/hud?obs=true`.
2. Set Width to `1920`, Height to `1080`, and FPS to `60`.
3. Leave Custom CSS empty — the `/hud` canvas renders natively at `1920×1080` with a transparent background.
4. For clean in-game feeds with killfeed only, run `cl_draw_only_deathnotices 1` in CS2 / CS:GO (or click **Clean HUD** inside **Director → Smart Observer**).
