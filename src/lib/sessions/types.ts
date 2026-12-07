import type { ChatRole } from "@/lib/providers/types";
import type { Role } from "@/lib/security/token";

export interface StoredMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
  /** Provider and model that produced an assistant message. */
  providerId?: string;
  model?: string;
  error?: string;
  /** The reply was interrupted (stop button, closed tab…). */
  stopped?: boolean;
}

/** A test session: one conversation with one chat backend. */
export interface Session {
  id: string;
  title: string;
  providerId: string;
  model: string;
  system: string;
  /** Optional name typed by the tester. */
  testerName: string;
  /** Who created it: owner (access code) or guest (QR link). */
  createdBy: Role | "open";
  /** Device id of the creator, used to show guests their own sessions only. */
  sid: string;
  createdAt: string;
  updatedAt: string;
  messages: StoredMessage[];
}

/** Light version used in lists. */
export interface SessionSummary {
  id: string;
  title: string;
  providerId: string;
  model: string;
  testerName: string;
  createdBy: Session["createdBy"];
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  preview: string;
}
