/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
// @ts-ignore
import firebaseConfig from "../firebase-applet-config.json";

// Initialize Firebase App gracefully
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || "(default)");
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Standard OAuth Login Trigger
export async function loginWithGoogle() {
  googleProvider.setCustomParameters({
    prompt: "select_account"
  });
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

// Log out
export async function logoutUser() {
  await signOut(auth);
}

// --- REQUIRED REAL-TIME DIAGNOSTIC ERROR HANDLER ---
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
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errorMessage = error instanceof Error ? error.message : String(error);
  
  // Check if it's a permission-denied or rules error, to ensure we throw when requested by system
  const isPermissionError = 
    errorMessage.toLowerCase().includes("permission") || 
    errorMessage.toLowerCase().includes("denied") ||
    errorMessage.toLowerCase().includes("unauthorized");

  const errInfo: FirestoreErrorInfo = {
    error: errorMessage,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };

  if (!isPermissionError) {
    // Gracefully fallback to offline operations and log detailed warning
    console.warn("Firestore Network/Connection error caught (proceeding in local offline mode):", JSON.stringify(errInfo));
    return;
  }

  console.error("Firestore Error Detailed Object: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
