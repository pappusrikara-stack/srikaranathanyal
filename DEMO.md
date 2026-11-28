# Demo video script (about 2 minutes)

## Before you record

1. This script matches the site with the games page. In the sorting game you can click a button or tap a 3D bin. Items are random, so each reload gives different ones.
2. In your terminal, from the project folder, run `npx http-server site`. Use the address it prints (usually `http://localhost:8080`).
3. Make two tabs:
   - Tab A: `http://localhost:8080/?coach=instant_feedback` (starts on the home page; its links keep `?coach=`)
   - Tab B: `http://localhost:8080/sort.html?coach=control`
4. Check that both show "Demo mode, not counted" in the game. In this mode the page sends no exposure and no events. **Never press Start on a URL without `?coach=` while recording or testing.** That would add you to the live experiment.
5. Open these Flagsmith screens in other tabs:
   - The `sorting_coach` flag, showing `control` and `instant_feedback`
   - The "Passed final round" metric (occurrence, `final_pass`, higher is better)
   - The experiment (id 1528), showing the hypothesis, the 50/50 split, the 100% rollout and that it is running (or its status that day)
   - The experiment results

   Only look. Do not save, edit, stop or end anything.
6. Practice one wrong pick: on any practice item, choose a bin you know is wrong.
7. For the results screen, finish one full game in a third tab (`sort.html?coach=instant_feedback`) before recording. Get 8 or more right to show the pass screen. Every answer is listed in `site/assets/js/items.js`. "Play again" repeats the same items, and reloading draws new ones. Say out loud that this is a demo round.

## Shot list and narration

Read at a calm pace. Cut the waiting and the extra clicks when you edit.

| Time | Show on screen | Say |
| --- | --- | --- |
| 0:00 to 0:10 | Tab A. Top of the page, then scroll down slowly through the 3D scene. | "A can. A bag. A battery. Where does each one go? A lot of us just guess. So I built Trash or Treasure, a game that teaches you in about two minutes." |
| 0:10 to 0:18 | Keep scrolling until the items drop into the four bins. Press Play the sorting game to show the games page. | "But what is the best way to teach it? I did not want to guess that too. So I made it an A/B test with Flagsmith." |
| 0:18 to 0:32 | In Tab A, open Can you sort it? and press Start. Make one right pick, show the reveal, press Next. Then make one wrong pick. | "In one version, called Tips as you go, you learn while you play. After each practice item, it tells you if you were right, and why. I am using demo mode, so none of this is counted." |
| 0:32 to 0:44 | Tab B. Press Start. Show the guide card, press Start practice, click two items. | "In the other version, Guide first, you read a short guide, then practice with no feedback. Both versions draw items the same way." |
| 0:44 to 0:54 | A few final round picks, then cut to the finished results screen from Tab A. | "Then everyone takes the same final round: ten items you did not practice, with no help. Eight or more is a pass. At the end you see every answer and why." |
| 0:54 to 1:02 | `EXPERIMENT.md` on screen: the hypothesis and the two versions. | "My hypothesis is that instant feedback will help more players pass than a guide first." |
| 1:02 to 1:16 | Flagsmith: the `sorting_coach` flag and its two values. | "In Flagsmith, one flag called sorting_coach picks your version, split fifty fifty. The site asks for the flag when you press Start. That records the exposure, so only people who start the game are counted." |
| 1:16 to 1:26 | Flagsmith: the "Passed final round" metric. | "The experiment has one metric, Passed final round. The game sends an event called final_pass when a player scores eight or more." |
| 1:26 to 1:34 | Flagsmith: the experiment page. | "Here is the experiment. The same random ID is used for the flag and the events, so Flagsmith can connect them. No names or emails." |
| 1:34 to 1:52 | A text card or EXPERIMENT.md showing the simulator tally, with the words SIMULATED TRAFFIC large on screen. | "To test the whole system, I sent 400 simulated visitors. My script counted 48.1 percent passing with the guide and 60.1 percent with instant feedback. To be honest, I programmed those odds myself, at 45 and 62 percent. So this winner only reflects my odds. It does not prove instant feedback teaches better." |
| 1:52 to 2:02 | Flagsmith: the results screen. | Use line A or line B below. |
| 2:02 to 2:10 | Back to the games page, then a few seconds of Pile Up. | "The simulation helps show the test is set up. Next, I want real players to answer the real question. Thanks for watching." |

### Results line

Fill the brackets only with numbers you can see on the Flagsmith results screen. If the screen does not show one of them, leave that sentence out. Check the traffic mix before you say it.

**Line A, if results are showing:**
"Flagsmith shows [CONTROL RESULT] for the guide and [FEEDBACK RESULT] for instant feedback. The lift is [LIFT], and the chance to beat control is [CHANCE]. This data includes [N REAL] real players and [N SIMULATED] simulated visitors."

**Line B, if results are not ready:**
"Flagsmith has not shown computed results yet, so I will not claim any. The numbers I just read are my script's own counts."

If you use line B, change the first closing sentence to: "The simulation was built to test the setup." Show the results screen exactly as it looks.

If Flagsmith's numbers differ from the script's counts, show them as they are. Do not mix the two. If real players have joined, do not call the result a real-player result, because Flagsmith combines everyone.

## Recording tips for Mac

- Press **Cmd+Shift+5**. Pick "Record Entire Screen" or "Record Selected Portion".
- In **Options**, choose your microphone. It may be off by default. Choose where to save the file. Save it outside the project folder.
- Press **Record**. To stop, press the stop button in the menu bar, or press Cmd+Control+Esc.
- Do a 10 second test first and listen to it.
- Turn on Do Not Disturb. Hide your bookmarks bar. Close email, chat and other private tabs.
- Use a clean browser window and zoom in so Flagsmith text is easy to read.
- Record in short clips. Join and trim them in iMovie.
- Aim for about 2 minutes. The shot list runs 2:10, so trim pauses. Check the official rules for a length limit.

## Never show a server key

- **Do not open Environment Settings, then SDK Keys, while recording.**
- Never show a key that starts with `ser.`, an API token, or a password.
- Do not record your terminal while a key is in it, in your command history, or in scrollback. Do not run the simulator during the recording.
- Hide your account email in the Flagsmith dashboard, by cropping or blurring.
- Watch the whole video once before you upload it. If a key shows up, delete that key in Flagsmith and record again. Blurring alone is not enough.

The client-side key in `site/assets/js/config.js` is public by design. The server-side key is secret.
