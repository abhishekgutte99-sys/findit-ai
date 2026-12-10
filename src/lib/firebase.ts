import { initializeApp } from "firebase/app";
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { doc, getDocFromServer, getFirestore } from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_SETTINGS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;

export const WORKSPACE_SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/drive.readonly",
];

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Ensure Google sign-in persists cleanly across tabs and reloads like a native Google web app
void setPersistence(auth, browserLocalPersistence).catch(() => {
  // Fallback to default browser persistence if restricted by third-party iframe policy
});

// Startup connection check (mandatory per Firebase integration guidelines)
async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
void testConnection();

// In-memory-only Google Workspace OAuth access token cache (never stored in localStorage/sessionStorage)
let cachedWorkspaceToken: string | null = null;
let isSigningIn = false;

export interface AuthErrorInfo {
  code:
    | "unauthorized-domain"
    | "popup-blocked"
    | "popup-closed"
    | "network"
    | "unknown";
  message: string;
  hostname?: string;
  firebaseSettingsUrl?: string;
}

export function parseFirebaseAuthError(error: unknown): AuthErrorInfo {
  const errObj = error as { code?: string; message?: string } | null;
  const code = errObj?.code || "";
  const rawMessage = errObj?.message || (error instanceof Error ? error.message : String(error));
  const hostname =
    typeof window !== "undefined" ? window.location.hostname : "your-domain.vercel.app";

  if (
    code === "auth/unauthorized-domain" ||
    rawMessage.includes("auth/unauthorized-domain")
  ) {
    return {
      code: "unauthorized-domain",
      hostname,
      firebaseSettingsUrl: FIREBASE_AUTH_SETTINGS_URL,
      message: `This domain (${hostname}) is not yet listed in Firebase Authentication's Authorized Domains for project ${FIREBASE_PROJECT_ID}. Add it once in Firebase Console to enable Google Sign-In on this site.`,
    };
  }

  if (code === "auth/popup-blocked" || rawMessage.includes("auth/popup-blocked")) {
    return {
      code: "popup-blocked",
      message:
        "Your browser blocked the Google Sign-In popup. Allow popups for this site and click Sign in with Google again.",
    };
  }

  if (
    code === "auth/popup-closed-by-user" ||
    code === "auth/cancelled-popup-request" ||
    rawMessage.includes("popup-closed-by-user")
  ) {
    return {
      code: "popup-closed",
      message:
        "The Google Sign-In window was closed before completing. Click Sign in with Google to try again.",
    };
  }

  if (
    code === "auth/network-request-failed" ||
    rawMessage.includes("network-request-failed")
  ) {
    return {
      code: "network",
      message:
        "Network connection interrupted while contacting Google Sign-In. Check your internet connection and retry.",
    };
  }

  return {
    code: "unknown",
    message: rawMessage || "Could not complete Google Sign-In. Please try again.",
  };
}

function buildGoogleProvider(forceConsent = false): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of WORKSPACE_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters(
    forceConsent
      ? { prompt: "consent select_account" }
      : { prompt: "select_account" }
  );
  return provider;
}

export function subscribeAuth(
  onUser: (user: User | null, hasWorkspaceToken: boolean) => void
) {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedWorkspaceToken = null;
      onUser(null, false);
    } else if (!isSigningIn) {
      onUser(user, Boolean(cachedWorkspaceToken));
    }
  });
}

export async function signInWithGoogleWorkspace(forceConsent = false): Promise<{
  user: User;
  accessToken: string | null;
}> {
  isSigningIn = true;
  try {
    const provider = buildGoogleProvider(forceConsent);
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    cachedWorkspaceToken = credential?.accessToken || null;
    return {
      user: result.user,
      accessToken: cachedWorkspaceToken,
    };
  } finally {
    isSigningIn = false;
  }
}

export function getWorkspaceAccessToken(): string | null {
  return cachedWorkspaceToken;
}

export function clearWorkspaceAccessToken(): void {
  cachedWorkspaceToken = null;
}

export async function signOutFirebase(): Promise<void> {
  cachedWorkspaceToken = null;
  await signOut(auth);
}

// Structured Firestore Error Handling (mandatory per Firebase integration guidelines)
export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
