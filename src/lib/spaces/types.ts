import type { ChatRole, DeferredState } from "@/lib/providers/types";

/*
 * A test session ("space" in the code): one assistant (connection + model +
 * instructions) shared with testers by QR code. Each tester has their own
 * conversations inside it.
 */

export interface SpaceAccess {
  /** Testers can join and chat. Closed = links stop working. */
  open: boolean;
  /** Ask the PIN after scanning the QR code. */
  pinRequired: boolean;
  /** 6-digit PIN, encrypted at rest (the owner needs to read it back). */
  pin: string;
  /** Bumped to invalidate every link and sign every tester out. */
  version: number;
}

export interface Space {
  id: string;
  name: string;
  /** Name testers see instead of the provider and model. */
  assistantName: string;
  /** Shown to testers as the first message (never sent to the model). */
  welcome: string;
  providerId: string;
  model: string;
  system: string;
  access: SpaceAccess;
  /** Number of testers who joined so far ("Testeur 4" is the 4th). */
  testerCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoredMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
  /** Model that produced an assistant message. */
  model?: string;
  error?: string;
  /** The reply was interrupted (stop button, closed tab…). */
  stopped?: boolean;
  /** The answer is expected later (a human validates it): Luette polls for it. */
  waiting?: WaitingReply;
}

export interface WaitingReply extends DeferredState {
  since: string;
  lastPoll?: string;
}

/** What the browser knows about a waiting reply (no internal address). */
export interface PublicWaiting {
  note?: string;
  since: string;
}

export interface Conversation {
  id: string;
  spaceId: string;
  title: string;
  /** Who chats: a tester (by device id) or the owner trying the session. */
  author: { kind: "owner" | "tester"; sid: string; name: string; number: number };
  messages: StoredMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface PublicMessage extends Omit<StoredMessage, "waiting"> {
  waiting?: PublicWaiting;
}

export interface PublicConversation extends Omit<Conversation, "author" | "messages"> {
  author: { kind: "owner" | "tester"; name: string; number: number };
  messages: PublicMessage[];
}

export interface ConversationSummary {
  id: string;
  title: string;
  author: { kind: "owner" | "tester"; name: string; number: number };
  messageCount: number;
  preview: string;
  createdAt: string;
  updatedAt: string;
}

/** What the owner sees in the list of sessions. */
export interface SpaceSummary {
  id: string;
  name: string;
  assistantName: string;
  providerId: string;
  model: string;
  open: boolean;
  pinRequired: boolean;
  testers: number;
  conversations: number;
  lastActivity: string;
  createdAt: string;
}

/** Full session for the owner (PIN readable). */
export interface SpaceDetail extends Omit<Space, "access"> {
  access: Omit<SpaceAccess, "pin"> & { pin: string };
}

/** What a tester may know about the session: no model, connection or instructions. */
export interface PublicSpace {
  id: string;
  name: string;
  assistantName: string;
  welcome: string;
}
