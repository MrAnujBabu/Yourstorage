# Prepare PDFs for Lovable Chat

## Goal
Add a clearly named per-PDF action that saves the real PDF to the user's device, then tells them to attach it manually in Lovable Chat. The app will not send files to Lovable automatically, connect accounts, or add a backend or AI Gateway.

## Implementation
- Reuse the existing local/Telegram download flow and its current large-file limits.
- Add the action only for PDF entries; leave the existing Download action and catalog JSON export unchanged.
- Update the success notice and recovery/roadmap notes to distinguish actual PDFs from metadata-only catalog JSON.
- Run the requested test suite and verify the menu and download notice in the preview.

## Technical details
Keep file reads and Telegram transfers in their existing client-side paths; do not persist or upload file bytes.
