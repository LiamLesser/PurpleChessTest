# PurpleChessWeb Forums Drop-In

These files are arranged using the paths expected by the `PurpleChessWeb` repository.

## Install

1. Copy `forums.html`, `forums.js`, and `background.css` into the repository root.
2. Copy the `forums_files` folder into the repository root, preserving its folder structure.
3. Replace the repository's root `sidebar.js` with this folder's `sidebar.js`. It adds the Forums link to existing pages that do not already have it.
4. Run `supabase/forums.sql` in the SQL Editor for the Supabase project used by the forums. This creates the forum tables, access policies, and starter boards.

The page reuses the repository's existing `PurpleChessLogo.png`, `PurpleChess_files/` styles and icons, `DiscordLogo.svg`, and `user-image.007dad08.svg`; those files are not duplicated here.

The SQL file is a database setup script, not a website asset. The forums need the Supabase database configured for the page's client settings before sign-in and posting will work.
