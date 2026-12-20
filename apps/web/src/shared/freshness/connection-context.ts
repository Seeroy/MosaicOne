"use client";

import { createContext, useContext } from "react";
import type { Connection } from "./connection.ts";

const ConnectionContext = createContext<Connection | null>(null);

export const ConnectionProvider = ConnectionContext.Provider;

export function useConnection(): Connection {
  const connection = useContext(ConnectionContext);
  if (connection === null) throw new Error("useConnection needs the QueryProvider above it");
  return connection;
}
