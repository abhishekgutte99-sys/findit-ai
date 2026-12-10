export type ItemCategory =
  | "Photo"
  | "Screenshot"
  | "Document / PDF"
  | "Notes / Whiteboard"
  | "ID / Receipt"
  | "Saved Link"
  | "Email Attachment";

export type SourcePlatform =
  | "Local Storage"
  | "Gmail"
  | "Google Drive"
  | "Google Photos"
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
  title: string;
  category: ItemCategory;
  extractedText: string;
  visualSummary: string;
  tags: string[];
  inferredDate: string;
  indexedAt: string;
  sourcePlatform: SourcePlatform;
  fileName: string;
  filePath: string;
  mimeType: string;
  fileSizeBytes?: number;
  previewImageUrl?: string;
  url?: string;
  emailMeta?: {
    from: string;
    to: string;
    subject: string;
    sentAt: string;
  };
  documentMeta?: {
    pages?: number;
    author?: string;
    accentLabel?: string;
    highlights?: string[];
  };
  isSample?: boolean;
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
  availableFolders?: string[];
  accountLabel?: string;
}

export interface IndexingJob {
  id: string;
  fileName: string;
  sourcePlatform: SourcePlatform;
  stage: "Reading file" | "Running OCR & vision" | "Extracting semantic context" | "Indexed" | "Error";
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

export interface UserSession {
  id: string;
  name: string;
  email: string;
  provider: "google" | "email" | "demo";
  avatarInitials: string;
  signedInAt: string;
  onboardingCompleted: boolean;
}

export interface WorkspaceSettings {
  theme: "dark" | "light";
  voiceLanguage: string;
  autoSummarizeLinks: boolean;
  includeSampleItems: boolean;
  defaultViewMode: "grid" | "list";
}
