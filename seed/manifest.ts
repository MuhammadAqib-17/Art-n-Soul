export type ManifestFile = { file: string; width: number; height: number };
export type ManifestEntry = { credit: string; sourceUrl: string; license: string; files: ManifestFile[] };
export type Manifest = Record<string, ManifestEntry>;
