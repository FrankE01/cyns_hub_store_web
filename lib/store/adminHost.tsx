"use client";

import React, {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";
import {
  isAdminHostHeader,
  storefrontOriginFromHost,
} from "../hosts";
import { toStorefrontHref } from "../adminPaths";

interface AdminHostContextValue {
  host: string;
  isAdminHost: boolean;
  toStorefrontHref: (path: string) => string;
}

const defaultValue: AdminHostContextValue = {
  host: "",
  isAdminHost: false,
  toStorefrontHref: (path) => path,
};

const AdminHostContext = createContext<AdminHostContextValue>(defaultValue);

function subscribeToHost() {
  return () => undefined;
}

function getBrowserHost() {
  return window.location.host;
}

function getServerHost() {
  return "";
}

export function AdminHostProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const host = useSyncExternalStore(
    subscribeToHost,
    getBrowserHost,
    getServerHost,
  );

  const value = useMemo<AdminHostContextValue>(() => {
    const isAdminHost = isAdminHostHeader(host);
    const storefrontOrigin = isAdminHost ? storefrontOriginFromHost(host) : "";

    return {
      host,
      isAdminHost,
      toStorefrontHref: (path: string) =>
        toStorefrontHref(path, storefrontOrigin),
    };
  }, [host]);

  return (
    <AdminHostContext.Provider value={value}>
      {children}
    </AdminHostContext.Provider>
  );
}

export function useAdminHost() {
  return useContext(AdminHostContext);
}
