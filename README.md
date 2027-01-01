# Daily Plan

A mobile-first 2027 reading, marathon training and workout schedule. Hosted on GitHub Pages. Checkmarks stay private in device-local storage and, when signed in, the user's own Supabase progress record. No progress belongs in the repository.

To update the public assignments, edit `generate-plan.mjs` and run `node generate-plan.mjs > plan.json`, then commit both. Dated overrides are supported; retain all unaffected dates. Do not store personal progress or other private information here. The calendar is based on America/New_York.

## Back up and restore progress

Open Backup, enter the email already used with Daily, and verify the code sent to that email. First sign-in copies existing guest checkmarks. Subsequent changes sync automatically, including offline changes when connectivity returns. On a new phone, open Daily Plan and sign in with the same email. The independent Export JSON and Import JSON options let you save a copy to Files/iCloud Drive and merge checkmarks without deleting current ones. Use the same sign-in on both devices. Cloud progress is in a separate authenticated RPC/table in the existing Daily project; see `supabase/schema.sql`. No service-role key, account tokens, or progress are committed. The free service can pause; an exported backup is a useful independent copy. Run `node test-sync.mjs` to test local migration, merge, reconnect and export/import.
