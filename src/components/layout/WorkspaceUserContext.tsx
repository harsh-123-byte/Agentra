"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { PublicUser } from "@/types/auth";

const WorkspaceUserContext = createContext<PublicUser | null>(null);

export function WorkspaceUserProvider({
  user,
  children,
}: {
  user: PublicUser;
  children: ReactNode;
}) {
  return (
    <WorkspaceUserContext.Provider value={user}>
      {children}
    </WorkspaceUserContext.Provider>
  );
}

export function useWorkspaceUser(): PublicUser | null {
  return useContext(WorkspaceUserContext);
}
