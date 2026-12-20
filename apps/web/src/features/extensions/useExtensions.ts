"use client";

import { listExtensionsOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";

const CHECK_POLL_MS = 2000;

export const useExtensions = () =>
  useQuery({
    ...listExtensionsOptions(),
    // checks run in the worker, so poll until done
    refetchInterval: (query) =>
      query.state.data?.servers.some((server) => server.checking) ? CHECK_POLL_MS : false,
  });
