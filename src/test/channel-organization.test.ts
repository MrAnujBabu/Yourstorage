import { describe, expect, it } from "vitest";
import { catalogChannels, catalogSchema, channelDisplayName, channelMatchesSource, emptyCatalog, mergeCatalogs, preserveChannelOrganization, telegramMessageLink } from "@/lib/study-library";
import { editChannelOrganization, moveChannel, parseChannelTags, tagChannels } from "@/lib/channel-organization";
import { parseBackup, serializeBackup } from "@/lib/workspace-backup";

const fixture = () => ({ ...emptyCatalog(), channels: [
  { id: "physics", name: "Original Physics", username: "mrphysicss", private: false, owned: false },
  { id: "maths", name: "Original Maths", username: "maths", private: false, owned: false },
  { id: "bio", name: "Original Biology", username: "biology", private: false, owned: false },
] });

describe("personal channel organization", () => {
  it("saves personal labels without changing Telegram identity or message links", () => {
    const original = fixture();
    const changed = editChannelOrganization(original, "physics", "My Physics", "NEET, Revision");
    const channel = changed.channels[0];
    expect(channel).toMatchObject({ name: "Original Physics", label: "My Physics", id: "physics", username: "mrphysicss", channelTags: ["NEET", "Revision"] });
    if (!channel) throw new Error("Missing channel");
    expect(channelDisplayName(channel)).toBe("My Physics");
    expect(channelMatchesSource(channel, "mrphysicss")).toBe(true);
    expect(telegramMessageLink({ channel: channel.username, messageId: 3970, protected: false })).toBe("https://t.me/mrphysicss/3970");
    expect(original.channels[0]).not.toHaveProperty("label");
  });
  it("clears labels and tags while retaining the original name", () => {
    const edited = editChannelOrganization(fixture(), "physics", "My Physics", "Revision");
    const cleared = editChannelOrganization(edited, "physics", "  ", "");
    const channel = cleared.channels[0];
    if (!channel) throw new Error("Missing channel");
    expect(channelDisplayName(channel)).toBe("Original Physics");
    expect(channel.channelTags).toEqual([]);
  });
  it("adds group tags only to chosen channels, deduplicated case-insensitively", () => {
    const edited = editChannelOrganization(fixture(), "physics", "Physics", "Revision");
    const grouped = tagChannels(edited, ["physics", "bio"], "revision, NEET");
    expect(grouped.channels[0]?.channelTags).toEqual(["Revision", "NEET"]);
    expect(grouped.channels[1]?.channelTags).toBeUndefined();
    expect(grouped.channels[2]?.channelTags).toEqual(["revision", "NEET"]);
  });
  it("rearranges channels up/down and leaves edge moves unchanged", () => {
    const original = fixture();
    const moved = moveChannel(original, "bio", -1);
    expect(catalogChannels(moved).map((entry) => entry.id)).toEqual(["physics", "bio", "maths"]);
    expect(catalogChannels(moveChannel(moved, "physics", 1)).map((entry) => entry.id)).toEqual(["bio", "physics", "maths"]);
    expect(moveChannel(original, "physics", -1)).toBe(original);
    expect(moveChannel(original, "bio", 1)).toBe(original);
  });
  it("retains labels, tags and ordering through catalog serialization and backup restore", () => {
    const edited = editChannelOrganization(moveChannel(fixture(), "bio", -1), "bio", "My Bio", "Revision");
    const reloaded = catalogSchema.parse(JSON.parse(JSON.stringify(edited)));
    expect(reloaded).toEqual(edited);
    expect(parseBackup(serializeBackup(edited, 1234567890)).catalog).toEqual(edited);
  });
  it("preserves current personal organization when a channel is re-added or a catalog is merged", () => {
    const edited = editChannelOrganization(moveChannel(fixture(), "bio", -1), "bio", "My Bio", "Revision");
    const existing = edited.channels.find((entry) => entry.id === "bio");
    const incoming = fixture().channels[2];
    if (!incoming) throw new Error("Missing fixture");
    expect(preserveChannelOrganization(existing, { ...incoming, name: "New Telegram name" })).toMatchObject({ name: "New Telegram name", label: "My Bio", channelTags: ["Revision"], order: 1 });
    expect(mergeCatalogs(edited, fixture()).channels.find((entry) => entry.id === "bio")).toMatchObject({ label: "My Bio", channelTags: ["Revision"], order: 1 });
  });
  it("supports legacy catalogs without personal metadata", () => {
    expect(catalogSchema.parse(fixture())).toEqual(fixture());
    expect(catalogChannels(fixture()).map((entry) => channelDisplayName(entry))).toEqual(["Original Physics", "Original Maths", "Original Biology"]);
  });
  it("bounds tags and labels, rejects unavailable channels and empty group tags", () => {
    expect(parseChannelTags(" Physics, physics, , Revision ")).toEqual(["Physics", "Revision"]);
    expect(() => parseChannelTags("x".repeat(41))).toThrow("40 characters");
    expect(() => parseChannelTags(Array.from({ length: 21 }, (_, i) => `tag${i}`).join(","))).toThrow("20 tags");
    expect(() => editChannelOrganization(fixture(), "physics", "x".repeat(81), "")).toThrow("80 characters");
    expect(() => editChannelOrganization(fixture(), "missing", "Label", "")).toThrow("no longer available");
    expect(() => moveChannel(fixture(), "missing", 1)).toThrow("no longer available");
    expect(() => tagChannels(fixture(), ["physics"], " , ")).toThrow("at least one");
  });
});
