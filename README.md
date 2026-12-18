# DiceTwin

An offline motion lab for comparing a real die under a moving cup with simulated rolls. Inspect the cup trajectory, replay a rigid cube in 3D, compare sound peaks with simulated contacts and check the **visible** face after the reveal.

Download the source ZIP from **Code → Download ZIP** and extract it. The ready-to-run app is in the top-level folder. The optional release workflow also packages the Windows launcher.

## Run locally

Open the included `DiceTwin.html` in a current version of Edge or Chrome. No server, login, API key or package installation is required. On Windows 10/11 you can also extract the Windows ZIP and run `Install-Windows.cmd` for a per-user Start menu shortcut. This copies the HTML to `%LOCALAPPDATA%\DiceTwin` and opens it in Edge app mode when available. To remove it, delete that directory and the DiceTwin shortcut in `shell:programs`. This is a browser-based desktop tool.

## Record an experiment

1. Fix a camera above a flat table. Use a contrasting cup, a light die with dark or red pips, good lighting and a clear view of the whole cup. Record with Camera or import a short MP4 or WebM. Codec support varies by browser. Save your own video separately if you need a permanent copy.
2. Note the starting face, cover the die and hold still. Slide the cup around without lifting it. Stop and wait before revealing the die.
3. Pause immediately before the shake. **Mark cup** and drag a box around the full width of the visible rim. This selects the tracking template and sets the start. Scrub to the last stationary frame before lifting the cup and click **Set end**. Use a 0.3–15 second interval within a clip of at most 90 seconds.
4. Enter the approximate inner diameter, die edge length and starting face. Click **Run analysis**. Try **Replay** at 0.25× and inspect the box for drift. Switch trial, drag to rotate or zoom the model. The shaded end of the timeline allows 1.25 seconds of extra settling. Space plays or pauses and left/right arrows step by 1/30 second when the page has focus.
5. Scrub past the reveal. Choose **Read face** and drag around the pips on the upper face with a light margin. Compare the circles with the image and correct the result if necessary. A count before the shake can also initialize the starting face.
6. **Export** saves a JSON report with tracked samples, model parameters, per-trial contacts, counts, seeds, selected trajectory and optional observation. CSV contains the selected trial at 60 Hz plus the last integration step. Times are relative to the selected start, positions in metres, rotation as a unit quaternion and angular speed in rad/s. Face 0 means unsettled.

## What the results mean

- A fixed grayscale patch is matched near its previous position at about 30 samples/s. The selected width calibrates the planar scale. A centered camera, distinctive rim and constant lighting matter. A moving camera, zoom, hand occlusion, perspective or blur can produce false motion. High-error samples flag large differences from the initial patch. The threshold is heuristic.
- A six-degree-of-freedom cube is integrated at 360 Hz with gravity, quaternion rotation and sequential corner impulses against a flat floor, cylindrical wall and lid. Model cup height equals its diameter. It assumes translation on a plane, without cup lift or tilt. Input motion is smoothed and wall speed limited to 2.6 m/s. Trials vary starting yaw, position, friction, restitution and scale with repeatable seeds.
- The virtual die is one **possible** trajectory. A hidden physical result is underdetermined. The histogram reports simulated frequencies, not calibrated probabilities or a winning prediction. With an unknown initial face each trial samples one. The observed face is kept separate and never used to choose a matching trial.
- Audio uses 5 ms first-difference energy and peak suppression. Other sounds can trigger peaks. Audio is compared on the timeline and does not drive the die. Unsupported audio or files larger than 128 MiB skip this lane. The dot counter uses connected dark regions on a light face and requires a manual crop.
- Processing runs in memory on the device. Closing or replacing the clip clears the session. Nothing is uploaded. A JSON export includes audio envelope measurements, not the recording itself.

## Develop and test

Source is in `src/`. Run `python build.py` to assemble the portable HTML. Run `node --test tests/engine.test.js` on Node 22 or later. For the browser test, install Python Playwright, install its Chromium browser, and run `python tests/browser.py`. The workflow uses the installed Windows Edge browser. Tests generate their own geometric video fixture. No user footage is distributed.
