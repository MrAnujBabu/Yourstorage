export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
export function isMediaKind(value: string): value is 'pdf' | 'image' | 'video' | 'audio' | 'document' {
  return value === 'pdf' || value === 'image' || value === 'video' || value === 'audio' || value === 'document';
}
export function isStudyStatus(value: string): value is 'not-started' | 'in-progress' | 'completed' {
  return value === 'not-started' || value === 'in-progress' || value === 'completed';
}
