import type { AnchorHTMLAttributes } from "react";
import { isNativeApp } from "@/lib/native-file-open";
import { openTelegramApp, TELEGRAM_APP_OPEN_ERROR } from "@/lib/telegram-app-link";

/** Website stays a normal HTTPS link; Android launches Telegram, never WebView. */
export function TelegramMessageAnchor({ href, onClick, children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a {...props} href={href} target="_blank" rel="noopener noreferrer" onClick={(event) => {
    onClick?.(event);
    if (!isNativeApp()) return;
    event.preventDefault();
    void openTelegramApp(href).catch(() => window.dispatchEvent(new Event(TELEGRAM_APP_OPEN_ERROR)));
  }}>{children}</a>;
}