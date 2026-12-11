# Dispatch design guide

Status: approved for release with the redesigned inbox as default. This is the current presentation guide. Older feature specifications remain implementation history; this guide takes precedence for presentation decisions.

## Purpose

Keep email visually primary while the user works with the real Codex harness beside it. Use Apple interaction guidance and existing Tabler controls. Do not introduce a second agent experience or simulate provider outcomes in the working client.

## Navigation

The narrow app rail switches between Mail, EA and To-dos. The adjacent sidebar holds New Message, mailboxes, labels, smart folders and accounts. The toolbar toggles folders and filters mail by account. Codex opens on demand. On narrow desktop windows it borrows the folder column until closed. The mailbox menu and keyboard shortcuts retain access to pane controls.

Comfortable rows show sender initials, subject, time, account, a preview, unread state and attachment indicators. The density button switches to compact rows. Search excerpts remain visible in both modes. Sidebar and density choices persist locally.

## Appearance

Dispatch follows the macOS appearance by default. In Dispatch.app, View → Appearance offers System, Light, and Dark; the choice persists in the web client and the shell mirrors it in the menu and the native window theme. The browser build follows the OS. Dark uses neutral near-black greys with hairline borders and the macOS blue accent (`services/web/src/dark.css` retunes the Tabler tokens); do not reintroduce tinted greys. Mail follows the theme. In dark mode the renderer rewrites inline colours the way Apple Mail does (`services/web/src/mail-colors.ts`): near-black and grey text inherits the theme colour, dark saturated colours are lightened until they read, light backgrounds are dropped. Only real layouts (coloured backgrounds, background images, three or more images) keep a light surface, and every message header has a Show in light / Show in dark switch for the cases the rule gets wrong.

## Reading and writing

Keep the grouped reader controls above the subject. Use one row of icon buttons with accessible names, tooltips and a More menu. Earlier messages expand in place. Message details include the full timestamp on hover.

Compose, Reply and Forward use one rich editor in the reading pane. Send, Attach, formatting, pop-out and Minimize stay in the top toolbar. Formatting is disclosed with Aa. Cc and Bcc appear when used. Quoted history stays folded, editable and part of the outgoing message. The account and save status stay at the bottom. Minimize restores the reader and keeps an explicit Unsent draft with a Resume control.

The attachment count opens a list for the entire thread. Inline file cards retain native open and preview controls. Mail activity shows failed actions and download controls. Sent Items confirms delivery.

## Codex

Use subdued neutral user bubbles and flat assistant responses. Healthy connection state can stay quiet. Work, connection problems and requests for attention have visible text, without requiring the user to interpret a coloured dot. Retain the configured model, reasoning controls and existing full Codex tool surface.

## Current scope

The wireframe's proposed-revision diff and Quick Look were exploration examples. This release retains the current editor revision workflow and native file-opening behavior; it does not ship new editing or file APIs. Test and approve those interaction changes separately if desired.

## References

- [Apple: designing for macOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-macos)
- [Apple: sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars)
- [Apple: toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars)
- [Apple: modality](https://developer.apple.com/design/human-interface-guidelines/modality)

## Local preview

Keep the installed Dispatch app running. In this worktree, run:

```sh
DISPATCH_LOCAL_PREVIEW=1 npm --prefix services/web run dev -- --port 8414 --strictPort
```

Open `http://127.0.0.1:8414`. The development-only Vite proxy uses the installed mail and agent services at ports 8411 and 8412. It starts no service, reads no private database and adds no credentials. Mail actions in this preview are real; use synthetic fixtures for automated sends and destructive-operation tests. This origin has its own presentation preferences and local editor recovery storage.

Normal builds and automated tests keep the existing direct service addresses. Opening the local preview does not change the installed app.

### Inbox controls

The main window and plain local URL open the new inbox. Use `/?layout=classic` in development to compare the previous interface. The work service uses port 8413.

The top row filters by account. The sidebar button toggles folders. On narrow desktop windows Codex takes the folder column's space. Close Codex to restore the folders. The button beside the list title changes row density. Use **C** to compose when the browser reserves **⌘N**.

Stars and the three colored labels are stored in this browser under the account and thread ID. They do not change Gmail. Starred, label and attachment views filter the current mailbox. Use **Find more in this mailbox** to continue through the index. The subject area and the menu retain printing, thread attachments and cross-thread work. In the reader, **Suggest replies** asks Codex for text in chat. The top Send button uses the regular Dispatch outbox. Separate pop-out windows retain their existing layout.

## Web pages

Mail links must never replace the workbench. A separate web window has permanent Dispatch-owned navigation, a readable current host and an explicit Return to Mail action. The website cannot draw over or remove these controls. Standard window close and keyboard commands work. Returning preserves the selected email and any unsaved draft; it does not reload mail. Use a real child webview for websites, because many sites reject iframe embedding.

## EA and To-dos rail extension

The app rail shows EA and To-dos below Mail.
Both use the existing list, reading and Codex panes. Task details show quiet status,
owner/date, source trail and direct actions; contact/topic chats remain scoped.
Suggestions are separate from explicit commitments. Review progress stays within
work views, without adding mail popups. See `docs/EA_TODOS.md`.
