export interface QueueMessage {
  messageId: string;
  topic: string;
  payload: Record<string, any>;
  status: "unread" | "processing" | "read";
  createdAt: Date;
  updatedAt: Date;
  processedAt: Date | null;
  requeuedAt: Date | null;
  consumeAttempts: number;
  retryCount: number;
  lastError: string | null;
  producedBy: string | null;
}
