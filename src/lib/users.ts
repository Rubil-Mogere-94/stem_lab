import type { User } from "./api";

export function newUserId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `user-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export const demoUser: User = {
  id: "demo-learner",
  name: "Demo Learner",
  email: "demo@stemlab.local",
  role: "learner",
};
