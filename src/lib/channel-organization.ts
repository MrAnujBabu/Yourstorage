import { catalogChannels, channelSchema, type StudyCatalog } from "./study-library";

export function parseChannelTags(value: string): string[] {
  const tags = value.split(",").map((tag) => tag.trim()).filter(Boolean);
  const seen = new Set<string>();
  const unique = tags.filter((tag) => {
    const key = tag.toLocaleLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (unique.length > 20 || unique.some((tag) => tag.length > 40))
    throw new Error("Use up to 20 tags, with at most 40 characters per tag.");
  return unique;
}

export function editChannelOrganization(catalog: StudyCatalog, id: string, label: string, tags: string): StudyCatalog {
  const source = catalogChannels(catalog).find((entry) => entry.id === id);
  if (!source) throw new Error("This channel is no longer available.");
  if (label.trim().length > 80) throw new Error("Keep the label within 80 characters.");
  const updated = channelSchema.parse({ ...source, label: label.trim(), channelTags: parseChannelTags(tags) });
  return { ...catalog, channels: catalog.channels.some((entry) => entry.id === id)
    ? catalog.channels.map((entry) => entry.id === id ? updated : entry)
    : [...catalog.channels, updated] };
}

export function tagChannels(catalog: StudyCatalog, ids: string[], tags: string): StudyCatalog {
  const added = parseChannelTags(tags);
  if (!added.length) throw new Error("Enter at least one group tag.");
  return ids.reduce((next, id) => {
    const source = catalogChannels(next).find((entry) => entry.id === id);
    if (!source) throw new Error("A selected channel is no longer available.");
    return editChannelOrganization(next, id, source.label ?? "", [...(source.channelTags ?? []), ...added].join(","));
  }, catalog);
}

export function moveChannel(catalog: StudyCatalog, id: string, direction: -1 | 1): StudyCatalog {
  const sources = catalogChannels(catalog);
  const index = sources.findIndex((entry) => entry.id === id);
  if (index === -1) throw new Error("This channel is no longer available.");
  const target = index + direction;
  const source = sources[index];
  const other = sources[target];
  if (!source || !other) return catalog;
  sources[index] = other;
  sources[target] = source;
  return { ...catalog, channels: sources.map((entry, order) => channelSchema.parse({ ...entry, order })) };
}
