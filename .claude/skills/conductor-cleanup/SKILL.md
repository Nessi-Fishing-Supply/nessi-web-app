---
name: conductor-cleanup
description: Prune expired depot entries past their retention period
user-invocable: true
---

# Conductor Cleanup

Prune expired entries from the conductor depot.

## Execution

`.conductor/` is tracked in git (see `.conductor/CLAUDE.md`), so every deletion below removes a
**tracked** file. Use `git rm -r` rather than `rm -rf` so the removals are staged and reviewable,
report what was pruned, and leave the commit to the user — never commit the deletions yourself.

1. Read all `state.json` files in `.conductor/depot/*/`
2. For each entry, check if `pruneAfter` timestamp has passed (compared to current date)
3. Confirm the list of directories to prune with the user before deleting anything
4. Delete directories where `pruneAfter` < now, with `git rm -r`
5. Display results:

```
🚂 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Conductor — Cleanup
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

   Scanned:  {total} depot entries
   Pruned:   {pruned_count} expired entries
   Retained: {retained_count} entries (within 60-day window)
```

If no depot entries exist: display "Depot is empty. Nothing to clean up."

## Retention Policy

- Default retention: 60 days from `completedAt`
- `pruneAfter` is set when a track moves to depot
- Only `depot/` entries are eligible for pruning — never touch `tracks/`
- Pruning is a destructive operation on tracked files. Confirm before deleting, stage with `git rm -r`, and never pass `--force` or `-f` to work around a dirty tree — stop and report instead.
