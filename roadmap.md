# Study library

- [x] Implement browser Telegram connection, accessible-channel scanning and media filters.
- [x] Add collections/subfolders, saved ordering, tags, notes and catalog export/import.
- [x] Add PDF/image/video readers and explicit bounded offline copies or disk downloads.
- [x] Implement direct sliced upload queue with 2 GB checks, pause/resume and confirmed-message records.
- [x] Preserve the local PDF receiver and default metadata-only folder storage.
- [x] Add optional passphrase-encrypted Telegram sessions in browser storage.
- [x] Match the supplied Lovable Files reference and use logically matched uploaded icons.
- [x] Explain no external backend is required; cross-device catalog sync is not included.
- [x] Verify local media workflows, catalog export, persistence and mobile layout.
- [ ] Verify Telegram login, channel access, upload/download and forwarding with the user's actual account; blocked on their in-app login and authorized media.
- [ ] Verify a real 40 GB library transfer; blocked on access to the user's folder and Telegram destination.

- [ ] Match the new reference screenshots with grid/list switching, compact file rows, collection previews, file menus and a bottom mobile search bar.
- [ ] Verify the updated file views on desktop and mobile without changing Telegram behavior.

## Deliberate limits

- Remote in-app previews download one item up to 100 MB; larger videos use direct-to-disk download, not guaranteed in-app streaming.
- Explicit offline media storage is bounded to 500 MB, with a 100 MB per-item limit; fresh offline website startup is not yet supported.
- Telegram is not a permanent backup guarantee. Interrupted current-file uploads restart; completed files remain in the catalog.
