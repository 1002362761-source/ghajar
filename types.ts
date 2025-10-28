
export enum Priority {
  High = 'high',
  Medium = 'medium',
  Low = 'low',
}

export interface Message {
  id: string;
  text: string;
  priority: Priority;
  pinned: boolean;
  active: boolean;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  expiresAt: string | null;
  deletedAt: string | null;
}
