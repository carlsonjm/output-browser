# Agent instructions

## Startup

1. Read `AGENTS.md`, `README.md` and `docs/README.md`, then only the documents
   the task needs. `docs/ARCHITECTURE.md` says which file holds what.
2. The product contract, plan, design approvals, test results and
   cross-repository dependencies belong to the suite record, kept privately
   with the Shuffle repository. Say so when it is not at hand.

## Rules

- This repository is public. Its documents, code comments and commit messages
  describe the software in the present tense. They carry no names, approvals or
  approval dates, and no chat or handover narration. Planned behaviour is kept
  privately, never here. `verify.sh` rejects text that names a person.
- Firefox is used as Mozilla publishes it. The frame changes Firefox's window
  through `profile/chrome/` and the settings files only; a change to Firefox's
  own files is a fork and is not made here. Never hand out a changed Firefox
  under Mozilla's name.
- The browser works without Shuffle. Anything that uses the desktop (Cards,
  islands, Search, Space follows Workspace) falls away cleanly when it is
  absent.
- Run `bash verify.sh` before every push.
- Visible changes follow an approved mock-up, and are checked on a running
  desktop before they are called done (`docs/TESTING.md`). Measure what is
  painted; don't report a fix that hasn't been seen.
- Tests use throwaway tabs, groups and Spaces, never a person's own.
- Never touch `~/.local/share/output-browser`, an earlier engine's data.
- Code comments explain code behaviour or reasoning only.
- The working branch is the default branch: every push is live. Never rewrite
  pushed history.
