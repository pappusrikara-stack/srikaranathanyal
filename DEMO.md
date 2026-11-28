# Demo video script (3 minutes)

## Before you record

1. Use your live site. If it is not online yet, use the local preview. Write its address in place of `SITE` below.
2. Open two tabs:
   - Tab A: `SITE/?coach=instant_feedback` (home page; its links keep `?coach=`)
   - Tab B: `SITE/sort.html?coach=control`
3. Both must show "Demo mode, not counted" in the sorting game. **Never press Start on an address without `?coach=` while recording.** That adds you to the live experiment.
4. Open these Flagsmith screens in other tabs. Only look. Do not save, edit, stop or end anything.
   - The `sorting_coach` flag, showing `control` and `instant_feedback`
   - The "Passed final round" metric
   - The experiment (id 1528): hypothesis, 50/50 split, 100% rollout
   - The experiment results
5. Open `EXPERIMENT.md` on GitHub, scrolled to the simulator tally.
6. In a third tab, finish one full demo game before recording, so you have a results screen. Answers are in `site/assets/js/items.js`. Reloading draws new items.
7. In Tab B, practice getting to the final round once so you are quick on camera.

## Script

Talk calmly. It is about 410 words, which fits 3 minutes. Cut waiting and extra clicks when you edit.

| Time | Show on screen | Say |
| --- | --- | --- |
| 0:00 to 0:18 | Tab A. Top of the home page, then scroll slowly. | "A can. A coffee cup. A dead battery. Which bin does each one go in? Most of us guess. A wrong guess can contaminate recycling, and some things, like lithium batteries, can even start fires." |
| 0:18 to 0:32 | Keep scrolling until the items drop into the bins. | "So I built Trash or Treasure, a website that teaches you to sort waste by playing. The 3D items and the animations are built in code with Three.js." |
| 0:32 to 0:55 | Press Play. Show the games page. Open Pile Up, play a few seconds, and make one wrong pick. | "There are five games. In Pile Up, you clear a heap of junk before the timer runs out. Pick the wrong bin, and another item falls on the pile. There are ten levels and a new daily pile. The games draw from 76 items." |
| 0:55 to 1:08 | Back to the games page. Open Can you sort it? | "But what is the best way to teach sorting? I didn't want to guess that too. So I made this game a real A/B test with Flagsmith." |
| 1:08 to 1:28 | Tab A. Press Start. One right pick, then one wrong pick, showing both reveals. | "Version one is called Tips as you go. After every practice item, you see if you were right, and why. I'm in demo mode, so none of this is counted." |
| 1:28 to 1:43 | Tab B. Press Start. Show the guide card, then two practice picks. | "Version two is called Guide first. You read a short guide, then you practice with no feedback." |
| 1:43 to 1:57 | The finished results screen. | "Then everyone takes the same kind of final round: ten items they didn't practice, with no help. Eight or more is a pass. At the end you see every answer and why." |
| 1:57 to 2:15 | Flagsmith: the flag, then the experiment page. | "In Flagsmith, one flag called sorting_coach picks your version, split fifty fifty. The site asks for the flag only when you press Start, so only people who actually play are counted." |
| 2:15 to 2:27 | Flagsmith: the metric. | "My metric is Passed final round. The game sends an event called final_pass when someone scores eight or more. No names or emails, just a random ID." |
| 2:27 to 2:47 | `EXPERIMENT.md` simulator tally, with SIMULATED TRAFFIC in large text. | "I sent 400 simulated visitors. My script counted 48 percent passing with the guide and 60 percent with instant feedback. But I programmed those odds myself, so this shows the test works. It doesn't prove which way teaches better." |
| 2:47 to 2:53 | Flagsmith: the results screen. | Say line A or line B below. |
| 2:53 to 3:00 | The home page. | "Next, real players will answer the real question. Try it yourself. Thanks for watching." |

## Results line

Use only numbers you can see on the Flagsmith screen.

- **A, results are showing:** "Flagsmith shows [guide result] for the guide and [feedback result] for instant feedback, mostly simulated traffic." Say "mostly" only if it is true. If every visitor is simulated, say "all simulated traffic".
- **B, results are not ready:** "Flagsmith hasn't shown computed results yet, so I won't claim any."

If Flagsmith's numbers differ from the script's counts, show them as they are.

## Recording on a Mac

- Press **Cmd+Shift+5**, then pick "Record Entire Screen" or "Record Selected Portion".
- In **Options**, choose your microphone. Save the file outside the project folder.
- Press **Record**. To stop, press Cmd+Control+Esc.
- Do a 10 second test first and listen to it.
- Turn on Do Not Disturb. Hide your bookmarks bar. Close email, chat and other private tabs.
- Record in short clips, then join and trim them in iMovie.
- Check the submission form and rules for a length limit.

## Never show a server key

- **Do not open Environment Settings, then SDK Keys, while recording.**
- Never show a key that starts with `ser.`, an API token, or a password.
- Do not record your terminal.
- Hide your account email in the Flagsmith dashboard, by cropping or blurring.
- Watch the whole video once before you upload it. If a key shows up, delete that key in Flagsmith and record again.
