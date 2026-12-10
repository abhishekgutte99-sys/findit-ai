export type ItemCategory =
  | "Photo"
  | "Screenshot"
  | "Document / PDF"
  | "Notes / Whiteboard"
  | "ID / Receipt"
  | "Saved Link"
  | "Email Attachment"
  | "WhatsApp Media";

export type SourcePlatform =
  | "Local Storage"
  | "Device Gallery"
  | "Gmail"
  | "Google Drive"
  | "WhatsApp"
  | "Web Links";

export type ConnectionStatus = "Connected" | "Permission Required" | "Syncing";

export type NavSection =
  | "search"
  | "sources"
  | "collections"
  | "activity"
  | "settings";

export interface IndexedItem {
  id: string;
  ownerId: string;
  title: string;
  category: ItemCategory;
  extractedText: string;
  visualSummary: string;
  visualAttributes?: string;
  tags: string[];
  inferredDate: string;
  indexedAt: string;
  sourcePlatform: SourcePlatform;
  fileName: string;
  filePath: string;
  mimeType: string;
  fileSizeBytes?: number;
  externalId?: string;
  externalUrl?: string;
  thumbnailDataUrl?: string;
  previewImageUrl?: string;
}

export interface DataSourceConnector {
  id: string;
  platform: SourcePlatform;
  displayName: string;
  description: string;
  status: ConnectionStatus;
  lastSyncedAt: string | null;
  readOnlyScopes: string[];
  selectedFolders?: string[];
  availableFolders?: Array<{ id: string; name: string }>;
  accountLabel?: string;
}

export interface IndexingJob {
  id: string;
  fileName: string;
  sourcePlatform: SourcePlatform;
  stage:
    | "Reading file"
    | "Running OCR & vision"
    | "Saving to cloud memory"
    | "Indexed"
    | "Error";
  progress: number;
  error?: string;
  indexedItemId?: string;
  startedAt: string;
}

export interface ActivityEvent {
  id: string;
  timestamp: string;
  type: "index" | "search" | "permission" | "sync" | "privacy";
  title: string;
  detail: string;
  sourcePlatform?: SourcePlatform;
}

export interface SearchMatch {
  id: string;
  relevanceScore: number;
  explanation: string;
  matchedSnippet: string;
}

export interface SemanticSearchResponse {
  directAnswer: string | null;
  citedItemIds: string[];
  matches: SearchMatch[];
}

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  photoURL?: string;
  avatarInitials: string;
  onboardingCompleted: boolean;
  theme: "dark" | "light";
  voiceLanguage: string;
  defaultViewMode: "grid" | "list";
}

export interface WorkspaceSettings {
  theme: "dark" | "light";
  voiceLanguage: string;
  defaultViewMode: "grid" | "list";
}
