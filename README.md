# MSFS G1000 for iPad

A replica of the in-game Garmin G1000 NXi (PFD + MFD, full bezel) that runs in Safari on an iPad and talks to Microsoft Flight Simulator 2020 over SimConnect.

![G1000 PFD on iPad: attitude, tapes, HSI, autopilot modes and flight plan inset](docs/pfd.png)

![G1000 MFD on iPad: engine indication strip and moving map with the active leg](docs/mfd.png)

*Screenshots from demo mode — open `http://<pc>:8080/?demo` (add `&page=MFD` for the MFD) to try the UI without MSFS running. Demo mode never talks to the sim.*

## Run it
1. Start MSFS 2020 and load an aircraft.
2. On the PC, in this folder: `npm start`
3. The console lists the addresses to open. Use the **Wi-Fi** one, e.g. `http://192.168.1.67:8080`, in Safari on the iPad (same Wi-Fi as the PC).
4. Safari → Share → **Add to Home Screen** for full-screen. Set iPad **Auto-Lock → Never** while flying (iOS only allows web wake-lock over HTTPS).

The dot at the top right of the bezel shows the link: red = iPad can't reach the PC, amber = PC reached but MSFS not connected, green = flying.

If the iPad can't connect: allow Node.js through Windows Firewall (the rule must cover the profile of your Wi-Fi network — Public or Private).

## Using the bezel on a touchscreen
- **Knobs:** tap the right half = one click clockwise, left half = counter-clockwise. Drag around the knob (or swipe) to spin fast.
- **Dual knobs:** the small center knob and the outer ring are separate touch targets.
- **PUSH** functions (HDG SYNC, PUSH 1-2, CRS CTR, PUSH PAN, PUSH CRSR): press and hold the knob ~½ s.
- **Long-press keys:** COM ⇆ held 2 s = EMERG 121.5; CLR held = DFLT MAP.
- **Softkeys:** the ▲ keys under the screen or the labels on the screen.
- **PFD / MFD:** switch at the top-left of the bezel.

## What's wired to the sim
Works out of the box (SimConnect key events):
- NAV/COM tuning (large/small knobs, standby transfer, PUSH 1-2 radio select, EMERG), HDG bug + sync, ALT SEL (1000/100 ft), CRS + CRS CTR, BARO, all AFCS keys (AP, FD, HDG, ALT, NAV, APR, BC, VS, FLC, NOSE UP/DN)
- Softkeys: CDI (GPS/NAV), OBS, Ident, XPDR code entry + VFR, STD Baro, plus local display options (inset map, wind, DME, bearing pointers, ALT units, Tmr/Ref, Nearest, Alerts)

**Optional — drive the in-sim G1000 too:** install the free [MobiFlight WASM module](https://github.com/MobiFlight/MobiFlight-WASM-Module) into your MSFS `Community` folder. The app detects it automatically ("SIM + G1000 LINK") and then every bezel key and knob — including FPL, PROC, D→, MENU, FMS knob, joystick and softkeys — is also sent to the sim's own G1000 using the official AS1000 H-events. Without it, those FMS keys only act on this app's local windows.

## Layout
- `server/` — Express + WebSocket server; `simconnectClient.js` (tagged SimVar stream, K events, MobiFlight bridge, nearest airports), `simvars.js`, `events.js`
- `public/` — the G1000: `pfd.js`, `mfd.js`, `topbar.js`, `softkeys.js`, `windows.js`, `controls.js` (bezel wiring), `knob.js` (touch input), `app.js`
