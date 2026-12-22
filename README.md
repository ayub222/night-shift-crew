# Night Shift Crew

A small team of AI agents that takes a boring developer chore off your plate overnight:
keeping docs in sync with the code, hunting TODO/FIXME debt, and re-running tests —
then leaving an honest morning report.

Built for the WeMakeDevs **Night Shift** hackathon (Sonar + Future AGI):
build with **Tirion**, run on **Omega** (`@future-agi/omega-core`).

## The crew
- **Scout agent** (`scout_scan` tool step): scans the target repo for TODO/FIXME and
  docs drift (package.json scripts missing from the README).
- **Fixer agent** (`fixer_apply` tool step): applies the safe fix (documents the missing
  commands), then verifies by running the target's test suite.
- Both run as steps of an Omega `defineWorkflow` graph via `AgentWorkflowRunner`.
  Every checkpoint is written to `runs/checkpoint.json` (tmp-file + rename), and crew
  state to `runs/state.json`, so killing the process mid-shift and restarting resumes
  from the last completed cycle — finished work is not repeated (fixes are idempotent).

## Run it
```bash
npm install
npm start            # full shift: 6.1 hours, a cycle every 15 minutes
npm run demo         # 36-second demo shift for the pull-the-plug test
npm test
```
Point it at your own repo with `TARGET_REPO=/path/to/repo npm start`.
Tune with `RUN_HOURS` and `CYCLE_MS`. No API key needed: the chore agents are
deterministic tools, so the overnight run costs nothing. See `.env.example`.

## Output
- `runs/night-shift.log` — timestamped log of every agent step (the 6-hour proof)
- `runs/morning-report.md` — what was fixed, what needs your attention, test status
- `runs/state.json`, `runs/checkpoint.json` — resume state

## Pull-the-plug test
Start `npm run demo`, kill it mid-sleep (Ctrl-C / kill), start it again:
it resumes at the next cycle from `runs/state.json` instead of starting over.

## Tools used

Tirion (build), Omega (runtime), SonarQube Cloud (quality gate), Node.js 22+.
## License

MIT — see [LICENSE](LICENSE).
