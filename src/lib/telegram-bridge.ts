import { throwPublicError } from "@/lib/public-error";
import { withTransferAbort, cancellableChunks } from "@/lib/cancelled-transfer";
import { LogLevel } from "telegram/extensions/Logger";
import { TelegramClient, Api } from "telegram";
import { StringSession } from "telegram/sessions";
import { Raw } from "telegram/events/Raw";
import { UpdateConnectionState } from "telegram/network";
import bigInt from "big-integer";
import { Buffer } from "buffer";
import { encryptSession, sealSession, type DeviceVault, type SessionVault } from "@/lib/session-vault";
import { BACKUP_MAX_BYTES, BACKUP_TAG, backupsToPrune, isBackupFileName, type BackupRef } from "@/lib/workspace-backup";
import { safeTelegramRequest, safeTelegramOperationError, telegramWaitSeconds, telegramConnectionInterrupted, withTelegramConnectionDeadline, withTelegramAuthorizationDeadline } from "@/lib/telegram-security";
import { canUpload, mediaKind, PREVIEW_LIMIT, type StudyItem, type StudyChannel, type ChannelSyncFilters, syncDateBounds, matchesChannelSync } from "@/lib/study-library";

export interface TelegramDestination {
  id: string;
  name: string;
}

export type TelegramTransportState = "connected" | "reconnecting" | "broken";

export class TelegramBridge {
  private client: TelegramClient;
  private cancelled = false;
  private scanConnection: Promise<void> | null = null;
  private transportState: TelegramTransportState = "reconnecting";
  private transportListeners = new Set<(state: TelegramTransportState) => void>();
  private connectionEvent: Raw;
  private connectionHandler: (update: UpdateConnectionState) => void;

  async logout(): Promise<void> {
    this.cancelled = true;
    return safeTelegramRequest(() => this.logoutRaw());
  }
  async disconnect(): Promise<void> {
    this.cancelled = true;
    return safeTelegramRequest(() => this.disconnectRaw());
  }
  onConnectionState(callback: (state: TelegramTransportState) => void): () => void {
    this.transportListeners.add(callback);
    callback(this.transportState);
    return () => this.transportListeners.delete(callback);
  }
  async destinations(): Promise<TelegramDestination[]> {
    return this.retryReadOnly(() => this.destinationsRaw());
  }
  async searchChannels(query: string): Promise<StudyChannel[]> {
    return this.retryReadOnly(() => this.searchChannelsRaw(query));
  }
  async scan(
    channel: string,
    offsetId: number,
    signal: AbortSignal,
    onProgress: (count: number) => void,
    filters: ChannelSyncFilters = { after: "", before: "", kind: "all", query: "" },
  ): Promise<{ items: StudyItem[]; nextOffset: number; exhausted: boolean }> {
    return safeTelegramRequest(async () => {
      await this.ensureScanConnection(signal);
      try {
        return await this.scanRaw(channel, offsetId, signal, onProgress, filters);
      } catch (error) {
        // Only replay a read-only page after a confirmed socket interruption.
        // Permission, flood and unknown errors must never trigger repeated requests.
        if (!telegramConnectionInterrupted(error)) throw error;
        await this.ensureScanConnection(signal, true);
        return this.scanRaw(channel, offsetId, signal, onProgress, filters);
      }
    });
  }
  private async ensureScanConnection(signal: AbortSignal, force = false): Promise<void> {
    if (signal.aborted) throw new Error("Scan stopped. Previously saved items are unchanged.");
    if (this.cancelled) throw new Error("TELEGRAM_CONNECTION_FAILED");
    if (force || !this.client.connected) {
      if (!this.scanConnection) {
        this.scanConnection = (async () => {
          let active = true;
          try {
            await withTelegramConnectionDeadline(async () => {
              const result = await this.client.connect();
              if (!active || this.cancelled || signal.aborted) {
                void this.client.disconnect().catch(() => undefined);
                throw new Error("TELEGRAM_CONNECTION_FAILED");
              }
              if (!result && !this.client.connected) throw new Error("TELEGRAM_CONNECTION_FAILED");
              this.setTransportState("connected");
            });
          } catch (error) {
            active = false;
            void this.client.disconnect().catch(() => undefined);
            throw error;
          }
        })().finally(() => { this.scanConnection = null; });
      }
      await this.scanConnection;
    }
    if (signal.aborted) throw new Error("Scan stopped. Previously saved items are unchanged.");
  }
  async preview(item: StudyItem, progress: (fraction: number) => void, signal?: AbortSignal): Promise<Blob> {
    return this.retryReadOnly(() => this.previewRaw(item, progress, signal), signal);
  }
  async *downloadChunks(
    item: StudyItem,
    progress: (fraction: number) => void,
    signal?: AbortSignal,
  ): AsyncGenerator<Uint8Array<ArrayBuffer>> {
    try {
      yield* this.downloadChunksRaw(item, progress, signal);
    } catch (error) {
      throwPublicError(safeTelegramOperationError(error));
    }
  }
  async upload(
    file: File,
    destination: string,
    caption: string,
    control: { wait: () => Promise<void>; progress: (fraction: number) => void },
  ): Promise<StudyItem["remote"]> {
    return safeTelegramRequest(() => this.uploadRaw(file, destination, caption, control));
  }
  async forward(item: StudyItem, destination: string): Promise<StudyItem["remote"]> {
    return safeTelegramRequest(() => this.forwardRaw(item, destination));
  }
  /** Uploads one small catalog document to the user's own Saved Messages. */
  async saveBackup(file: File, caption: string): Promise<number> {
    return safeTelegramRequest(() => this.saveBackupRaw(file, caption));
  }
  async listBackups(): Promise<BackupRef[]> {
    return this.retryReadOnly(() => this.listBackupsRaw());
  }
  async readBackup(messageId: number): Promise<string> {
    return this.retryReadOnly(() => this.readBackupRaw(messageId));
  }
  /** Removes only this app's own older backup documents; returns how many were removed. */
  async pruneBackups(): Promise<number> {
    return safeTelegramRequest(() => this.pruneBackupsRaw());
  }

  constructor(
    private readonly apiId: number,
    private readonly apiHash: string,
    session = "",
  ) {
    if (!Number.isSafeInteger(apiId) || apiId <= 0 || !/^[a-f0-9]{32}$/i.test(apiHash))
      throw new Error("Enter a valid numeric API ID and 32-character API Hash.");
    this.client = new TelegramClient(new StringSession(session), apiId, apiHash, {
      connectionRetries: 3,
      useWSS: true,
      floodSleepThreshold: 60,
    });
    this.client.setLogLevel(LogLevel.NONE);
    this.connectionEvent = new Raw({ types: [UpdateConnectionState] });
    this.connectionHandler = (update) => {
      this.transportState = update.state === UpdateConnectionState.connected
        ? "connected"
        : update.state === UpdateConnectionState.broken
          ? "broken"
          : "reconnecting";
      for (const listener of this.transportListeners) listener(this.transportState);
    };
    this.client.addEventHandler(this.connectionHandler, this.connectionEvent);
  }

  private async waitForTransportRecovery(signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) throw new DOMException("Download canceled.", "AbortError");
    if (this.cancelled) throw new Error("TELEGRAM_CONNECTION_FAILED");
    if (this.transportState === "connected") return;
    // GramJS does not always emit a "connected" update after it reconnects, so an
    // open socket counts as recovered instead of waiting for an event that never comes.
    if (this.client.connected) {
      this.setTransportState("connected");
      return;
    }
    // Actively reopen the socket once; read-only callers retry after this resolves.
    void this.client.connect().then(
      () => { if (this.client.connected && !this.cancelled) this.setTransportState("connected"); },
      () => undefined,
    );
    await new Promise<void>((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout> | null = null;
      const cleanup = () => {
        if (timer !== null) clearTimeout(timer);
        this.transportListeners.delete(onState);
        signal?.removeEventListener("abort", onAbort);
      };
      const finish = (error?: Error) => {
        cleanup();
        if (error) reject(error);
        else resolve();
      };
      const onAbort = () => finish(new DOMException("Download canceled.", "AbortError"));
      const onState = (state: TelegramTransportState) => {
        if (state === "connected") finish();
        else if (state === "broken") finish(new Error("TELEGRAM_CONNECTION_FAILED"));
      };
      this.transportListeners.add(onState);
      timer = setTimeout(() => finish(new Error("TELEGRAM_CONNECTION_TIMEOUT")), 30_000);
      signal?.addEventListener("abort", onAbort, { once: true });
      if (signal?.aborted) onAbort();
      else if (this.transportState === "connected" || this.client.connected) finish();
    });
  }

  private setTransportState(state: TelegramTransportState): void {
    if (this.transportState === state) return;
    this.transportState = state;
    for (const listener of this.transportListeners) listener(state);
  }

  private async retryReadOnly<T>(request: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    try {
      return await withTransferAbort(request(), signal);
    } catch (error) {
      if (signal?.aborted) throw new DOMException("Download canceled.", "AbortError");
      if (!telegramConnectionInterrupted(error))
        throwPublicError(safeTelegramOperationError(error));
      try {
        await this.waitForTransportRecovery(signal);
        return await withTransferAbort(request(), signal);
      } catch (retryError) {
        if (retryError instanceof DOMException && retryError.name === "AbortError") throw retryError;
        throwPublicError(safeTelegramOperationError(retryError));
      }
    }
  }

  async login(phone: string, ask: (step: "code" | "password") => Promise<string>): Promise<void> {
    await this.connectForAuth();
    try {
      await withTelegramAuthorizationDeadline(({ pause, resume }) => {
        const askUser = async (step: "code" | "password") => {
          if (this.cancelled) throw new Error("AUTH_USER_CANCEL");
          pause();
          try {
            return await ask(step);
          } finally {
            resume();
          }
        };
        return this.client.start({
          phoneNumber: phone,
          phoneCode: () => askUser("code"),
          password: () => askUser("password"),
          onError: (error) => {
            throw error;
          },
        });
      });
    } catch (error) {
      this.cancelled = true;
      void this.client.disconnect().catch(() => undefined);
      throw error;
    }
  }
  private async connectForAuth(): Promise<void> {
    if (this.cancelled) throw new Error("AUTH_USER_CANCEL");
    try {
      const established = await withTelegramConnectionDeadline(async () => {
        const result = await this.client.connect();
        if (this.cancelled) {
          // A connection may finish after cancellation or the deadline. Close it
          // again instead of leaving a late, abandoned transport alive.
          void this.client.disconnect().catch(() => undefined);
          throw new Error("AUTH_USER_CANCEL");
        }
        return result;
      });
      if (this.cancelled) throw new Error("AUTH_USER_CANCEL");
      // GramJS returns false after exhausted retries. Its start() otherwise proceeds
      // into authorization requests on a disconnected sender and can wait forever.
      if (!established && !this.client.connected) throw new Error("TELEGRAM_CONNECTION_FAILED");
      this.setTransportState("connected");
    } catch (error) {
      this.cancelled = true;
      void this.client.disconnect().catch(() => undefined);
      throw error;
    }
  }
  private async logoutRaw(): Promise<void> {
    try {
      await this.client.invoke(new Api.auth.LogOut());
    } finally {
      await this.client.disconnect();
    }
  }
  private async disconnectRaw(): Promise<void> {
    await this.client.disconnect();
  }
  session(): string {
    return String(this.client.session.save());
  }
  async encryptedSession(passphrase: string): Promise<SessionVault> {
    if (this.cancelled || !this.client.connected) throw new Error("TELEGRAM_CONNECTION_FAILED");
    return encryptSession(
      { apiId: this.apiId, apiHash: this.apiHash, session: this.session() },
      passphrase,
    );
  }
  /** Seals the active login for "Stay connected on this device". */
  async deviceSession(key: CryptoKey): Promise<DeviceVault> {
    if (this.cancelled || !this.client.connected) throw new Error("TELEGRAM_CONNECTION_FAILED");
    return sealSession({ apiId: this.apiId, apiHash: this.apiHash, session: this.session() }, key);
  }
  async restore(): Promise<void> {
    await this.connectForAuth();
    try {
      // GramJS checkAuthorization() turns every failure into "not authorized",
      // which reported a dropped connection or a rate limit as a revoked session.
      // Ask Telegram directly so the real error reaches the safe error mapping.
      await withTelegramConnectionDeadline(() => this.client.invoke(new Api.updates.GetState()));
    } catch (error) {
      this.cancelled = true;
      void this.client.disconnect().catch(() => undefined);
      throw error;
    }
  }
  private async entity(channel: string) {
    const numeric = /^-?\d+$/.test(channel);
    try {
      return await this.client.getInputEntity(numeric ? bigInt(channel) : channel);
    } catch (error) {
      if (!numeric || !(error instanceof Error) || !/Could not find (?:the )?input entity/.test(error.message)) throw error;
      // StringSession restores authorization, not channel access hashes. Hydrate
      // only from this account's own dialogs; never join or guess private peers.
      const dialogs = await this.client.getDialogs({ limit: 1000 });
      const dialog = dialogs.find((entry) => String(entry.id) === channel);
      if (!dialog?.entity) throwPublicError("This channel is not available in your Telegram account’s channel list. Search and select it again before scanning.");
      return this.client.getInputEntity(dialog.entity);
    }
  }

  private async destinationsRaw(): Promise<TelegramDestination[]> {
    const dialogs = await this.client.getDialogs({ limit: 100 });
    return [
      { id: "me", name: "Saved Messages" },
      ...dialogs
        .filter((dialog) => dialog.isChannel || dialog.isGroup)
        .map((dialog) => ({ id: String(dialog.id), name: dialog.title || String(dialog.id) })),
    ];
  }

  private async searchChannelsRaw(query: string): Promise<StudyChannel[]> {
    const dialogs = await this.client.getDialogs({ limit: 200 });
    const channels = new Map<string, StudyChannel>();
    const add = (chat: Api.TypeChat | undefined) => {
      if (!(chat instanceof Api.Channel) || !chat.broadcast) return;
      const id = `-100${chat.id.toString()}`;
      channels.set(id, {
        id,
        name: chat.title,
        username: chat.username ?? "",
        private: !chat.username,
        owned: Boolean(chat.creator || chat.adminRights),
      });
    };
    for (const dialog of dialogs) {
      const entity = dialog.entity;
      if (entity instanceof Api.Channel) add(entity);
    }
    if (query.trim().length >= 3) {
      const result = await this.client.invoke(
        new Api.contacts.Search({ q: query.trim().replace(/^@/, ""), limit: 50 }),
      );
      for (const chat of result.chats) add(chat);
    }
    return [...channels.values()];
  }

  private async scanRaw(
    channel: string,
    offsetId: number,
    signal: AbortSignal,
    onProgress: (count: number) => void,
    filters: ChannelSyncFilters,
  ): Promise<{ items: StudyItem[]; nextOffset: number; exhausted: boolean }> {
    const { start, end } = syncDateBounds(filters);
    const entity = await this.entity(channel);
    const items: StudyItem[] = [];
    let count = 0;
    let last = offsetId;
    let reachedStart = false;
    const mediaFilter = filters.kind === "video" ? new Api.InputMessagesFilterVideo()
      : filters.kind === "image" ? new Api.InputMessagesFilterPhotos()
      : filters.kind === "pdf" || filters.kind === "document" ? new Api.InputMessagesFilterDocument() : null;
    for await (const message of this.client.iterMessages(entity, {
      limit: 200, offsetId,
      ...(Number.isFinite(end) && !offsetId ? { offsetDate: Math.ceil(end / 1000) } : {}),
      ...(mediaFilter ? { filter: mediaFilter } : {}),
    })) {
      if (signal.aborted) throw new Error("Scan stopped. Previously saved items are unchanged.");
      count++;
      last = message.id;
      onProgress(count);
      if (message.date * 1000 < start) { reachedStart = true; break; }
      if (message.date * 1000 >= end) continue;
      const document = message.document;
      const photo = message.photo;
      if (!document && !photo) continue;
      const filename = String(
        message.file?.name || (document ? `Document-${message.id}` : `Image-${message.id}.jpg`),
      );
      const kind = photo ? "image" : (mediaKind(filename, document?.mimeType) ?? "document");
      const caption = message.message || "";
      if (!matchesChannelSync({ date: message.date * 1000, kind, name: filename, caption }, filters)) continue;
      items.push({
        id: `tg:${channel}:${message.id}`,
        name: filename,
        kind,
        size: Number(message.file?.size ?? 0),
        date: message.date * 1000,
        caption,
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        remote: { channel, messageId: message.id, protected: Boolean(message.noforwards) },
      });
    }
    return { items, nextOffset: last, exhausted: reachedStart || count < 200 };
  }

  private async message(item: StudyItem) {
    if (!item.remote) throw new Error("No Telegram copy is recorded for this item.");
    const entity = await this.entity(item.remote.channel);
    const messages = await this.client.getMessages(entity, { ids: [item.remote.messageId] });
    const message = messages[0];
    if (!message?.media)
      throw new Error("This media is no longer available, or your account cannot access it.");
    return { message, entity };
  }

  private async previewRaw(item: StudyItem, progress: (fraction: number) => void, signal?: AbortSignal): Promise<Blob> {
    if (signal?.aborted) throw new DOMException("Download canceled.", "AbortError");
    const { message } = await withTransferAbort(this.message(item), signal);
    const actualSize = Number(message.file?.size ?? item.size);
    if (!actualSize || actualSize > PREVIEW_LIMIT)
      throw new Error(
        "For large media, use Download & open to save directly to disk without filling browser memory.",
      );
    const buffer = await withTransferAbort(this.client.downloadMedia(message, {
      progressCallback: (received, total) => {
        if (signal?.aborted) throw new DOMException("Download canceled.", "AbortError");
        progress(Number(received) / Number(total));
      },
    }), signal);
    if (signal?.aborted) throw new DOMException("Download canceled.", "AbortError");
    if (!buffer || typeof buffer === "string")
      throw new Error("Telegram did not return the media bytes.");
    const bytes = new Uint8Array(buffer);
    return new Blob([bytes], {
      type:
        message.document?.mimeType || (item.kind === "image" ? "image/jpeg" : "application/pdf"),
    });
  }

  private async *downloadChunksRaw(
    item: StudyItem,
    progress: (fraction: number) => void,
    signal?: AbortSignal,
  ): AsyncGenerator<Uint8Array<ArrayBuffer>> {
    if (signal?.aborted) throw new DOMException("Download canceled.", "AbortError");
    const { message, entity } = await this.retryReadOnly(() => this.message(item), signal);
    const document = message.document;
    if (!document) {
      const blob = await this.preview(item, progress, signal);
      yield new Uint8Array(await blob.arrayBuffer());
      return;
    }
    let received = 0;
    const location = new Api.InputDocumentFileLocation({
      id: document.id,
      accessHash: document.accessHash,
      fileReference: document.fileReference,
      thumbSize: "",
    });
    for await (const chunk of cancellableChunks(this.client.iterDownload({
      file: location,
      requestSize: 512 * 1024,
      fileSize: document.size,
      dcId: document.dcId,
      msgData: [entity, message.id],
    }), signal)) {
      if (signal?.aborted) throw new DOMException("Download canceled.", "AbortError");
      received += chunk.length;
      progress(received / Number(document.size));
      yield new Uint8Array(chunk);
    }
  }

  private async uploadRaw(
    file: File,
    destination: string,
    caption: string,
    control: { wait: () => Promise<void>; progress: (fraction: number) => void },
  ): Promise<StudyItem["remote"]> {
    if (!canUpload(file.size))
      throw new Error("Uploads must be non-empty and no larger than the app's 2 GB target.");
    const entity = await this.entity(destination);
    const id = bigInt(
      new DataView(crypto.getRandomValues(new Uint8Array(8)).buffer).getBigInt64(0).toString(),
    );
    const chunkSize = 512 * 1024;
    const parts = Math.ceil(file.size / chunkSize);
    const large = file.size > 10 * 1024 ** 2;
    for (let part = 0; part < parts; part++) {
      await control.wait();
      const bytes = Buffer.from(
        await file
          .slice(part * chunkSize, Math.min(file.size, (part + 1) * chunkSize))
          .arrayBuffer(),
      );
      // Only one bounded slice is read into memory; never buffer a multi-GB File.
      const request = large
        ? new Api.upload.SaveBigFilePart({
            fileId: id,
            filePart: part,
            fileTotalParts: parts,
            bytes,
          })
        : new Api.upload.SaveFilePart({ fileId: id, filePart: part, bytes });
      let sent = false;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          sent = await this.client.invoke(request);
          if (sent) break;
        } catch (error) {
          // Retrying while Telegram asks to wait only lengthens the limit.
          if (attempt === 2 || telegramWaitSeconds(error) !== null) throw error;
          await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
        }
      }
      if (!sent) throw new Error("Telegram rejected an upload chunk. Retry this file.");
      control.progress(Math.min(1, ((part + 1) * chunkSize) / file.size));
    }
    await control.wait();
    const input = large
      ? new Api.InputFileBig({ id, parts, name: file.name })
      : new Api.InputFile({ id, parts, name: file.name, md5Checksum: "" });
    const result = await this.client.sendFile(entity, {
      file: input,
      caption,
      forceDocument: true,
      attributes: [new Api.DocumentAttributeFilename({ fileName: file.name })],
    });
    return { channel: destination, messageId: result.id, protected: Boolean(result.noforwards) };
  }

  private async saveBackupRaw(file: File, caption: string): Promise<number> {
    if (!isBackupFileName(file.name) || !file.size || file.size > BACKUP_MAX_BYTES)
      throw new Error("This backup is larger than the 10 MB limit.");
    const remote = await this.uploadRaw(file, "me", caption, {
      wait: async () => undefined,
      progress: () => undefined,
    });
    if (!remote) throw new Error("Telegram did not confirm the backup.");
    return remote.messageId;
  }

  // Only documents in Saved Messages that carry both the backup tag and the app's
  // own file name are ever treated as backups, for reading and for removal alike.
  private async listBackupsRaw(): Promise<BackupRef[]> {
    const found = new Map<number, BackupRef>();
    const collect = (messages: Api.Message[]) => {
      for (const message of messages) {
        const name: unknown = message.file?.name;
        if (!message.document || !isBackupFileName(name)) continue;
        if (!(message.message || "").includes(BACKUP_TAG)) continue;
        found.set(message.id, {
          messageId: message.id,
          date: message.date * 1000,
          name,
          size: Number(message.file?.size ?? 0),
        });
      }
    };
    collect(await this.client.getMessages("me", { search: BACKUP_TAG, limit: 30 }));
    if (!found.size)
      collect(
        await this.client.getMessages("me", {
          limit: 100,
          filter: new Api.InputMessagesFilterDocument(),
        }),
      );
    return [...found.values()].toSorted((a, b) => b.date - a.date || b.messageId - a.messageId);
  }

  private async readBackupRaw(messageId: number): Promise<string> {
    const messages = await this.client.getMessages("me", { ids: [messageId] });
    const message = messages[0];
    if (!message?.document || !isBackupFileName(message.file?.name))
      throw new Error("No backup of your library was found in your Telegram Saved Messages.");
    if (Number(message.file?.size ?? 0) > BACKUP_MAX_BYTES)
      throw new Error("This backup is larger than the 10 MB limit.");
    const buffer = await this.client.downloadMedia(message, {});
    if (!buffer || typeof buffer === "string")
      throw new Error("Telegram did not return the media bytes.");
    return new TextDecoder().decode(new Uint8Array(buffer));
  }

  private async pruneBackupsRaw(): Promise<number> {
    const ids = backupsToPrune(await this.listBackupsRaw());
    if (ids.length) await this.client.deleteMessages("me", ids, { revoke: true });
    return ids.length;
  }

  private async forwardRaw(item: StudyItem, destination: string): Promise<StudyItem["remote"]> {
    const { message, entity } = await this.message(item);
    if (message.noforwards || item.remote?.protected)
      throw new Error(
        "This channel restricts saving or forwarding. The app cannot bypass that restriction.",
      );
    const result = await this.client.forwardMessages(await this.entity(destination), {
      messages: [message.id],
      fromPeer: entity,
    });
    const saved = result[0];
    if (!saved) throw new Error("Telegram did not confirm the forwarded copy.");
    return { channel: destination, messageId: saved.id, protected: Boolean(saved.noforwards) };
  }
}
