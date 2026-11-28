# Finish and submit

**Deadline: Sunday Nov 29, 2026, 8:00 PM IST. That is 8:30 AM US Central on Sunday.** Try to finish on Saturday.

Do these in order.

- [ ] 1. **Delete the exposed server key.** In Flagsmith, open Environment Settings, then SDK Keys, and delete that server-side key. Do this now. If you need to run the simulator again, make a new key, keep it out of files, chat and video, and delete it after. Keep the client-side key.
- [ ] 2. **Register on the hackathon page.** Read the rules there, including who can enter, the age rules and any video length limit.
- [ ] 3. **Open the submission form** and read every question before recording. It asks what you built, which parts of Flagsmith you used, a walkthrough of the experiment, screenshots of the Flagsmith results (up to 3 images, 5 MB each) and your feedback on Flagsmith. For questions, use the Discord at https://discord.gg/hFhxNtXzgm.
- [ ] 4. **Try the new site yourself.** Play the sorting game and the other four games. Test both versions using only `?coach=control` and `?coach=instant_feedback`.
- [ ] 5. **Decide on a live demo.** If you put the site online, add the address to `README.md` and replace the two URLs marked DEPLOY STEP in `site/index.html`, plus add the image they point to. If not, remove the "Live demo" line from the README.
- [ ] 6. **Check Flagsmith results.** Save a screenshot. Fill in the placeholders in `EXPERIMENT.md` only with what Flagsmith shows. If results are not ready, say so there. State the mix of real and simulated players. Check the screenshot for keys and your email.
- [ ] 7. **Choose a license (optional unless the rules ask).** The project has no `LICENSE` file. Without one, others do not get permission to reuse the code. MIT is a common choice. Ask a parent or teacher if unsure.
- [ ] 8. **Record the video** using `DEMO.md`. Watch it once all the way through and check for keys and private information.
- [ ] 9. **Upload the video** somewhere judges can open without asking for access, such as an unlisted YouTube video, unless the rules say otherwise. Add the link to `README.md`.
- [ ] 10. **Prepare the files for git.** In this folder, run `find . -flags +dataless -not -path '*/node_modules/*'`. If it lists files, they are stored in iCloud and git may hang. In Finder, right-click the project folder, choose "Download Now" if shown, and run the check again. If git still hangs, copy the project to a folder outside Desktop and work from the copy.
- [ ] 11. **Check for secrets one more time.** Run `grep -rnI 'ser\.[A-Za-z0-9]' . --exclude-dir=node_modules | cut -d: -f1,2`. It prints only file names and line numbers. Look at any match before you go on. Image files need to be checked by eye.
- [ ] 12. **Make the public GitHub repo** from the `trash-or-treasure/` folder, not the folder above it. Before your first commit, set your git email to your GitHub "noreply" address, and think about what name you want public. Run `git status` before committing. Make sure `node_modules`, `review/`, `.env` and recordings are not listed.
- [ ] 13. **Fix the repo link.** The footer on the pages in `site/` still points to `#`. Put in the real repo address, then commit and push. Redeploy if the site is live.
- [ ] 14. **Test as a stranger.** Open the repo and video in a private window. Read the README and check that the links work and no `[placeholder]` is left without a reason.
- [ ] 15. **Submit** the way the organizers told you. Include the public repo and the video. Save proof that you submitted.
- [ ] 16. **Optional bonus:** star Flagsmith on GitHub at https://github.com/Flagsmith/flagsmith.
- [ ] 17. **Check again** that the exposed server key, and any newer one you no longer need, is deleted.
