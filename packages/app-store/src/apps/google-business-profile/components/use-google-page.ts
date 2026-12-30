"use client";

import { appsApi } from "@hacado/api-sdk/admin/apps";
import React from "react";
import { parseGbpListPage } from "../models";

export const GBP_LIST_PAGE_SIZE = 10;

export function useGoogleListPage<T>({
  appId,
  route,
  pageSize = GBP_LIST_PAGE_SIZE,
  onError,
}: {
  appId: string;
  route: string;
  pageSize?: number;
  onError: (error: unknown) => void;
}) {
  const [items, setItems] = React.useState<T[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [pageIndex, setPageIndex] = React.useState(0);
  const [pageTokens, setPageTokens] = React.useState<(string | undefined)[]>([
    undefined,
  ]);

  const [nextPageToken, setNextPageToken] = React.useState<
    string | undefined
  >();

  const load = React.useCallback(
    async (index: number, tokens: (string | undefined)[]) => {
      setLoading(true);

      try {
        const page = await appsApi.callAdminApp<unknown>(appId, route, {
          method: "GET",
          query: {
            pageSize,
            pageToken: tokens[index],
          },
        });

        const { items: nextItems, nextPageToken: nextPage } =
          parseGbpListPage<T>(page);

        if (nextItems.length === 0 && index > 0) {
          const previous = tokens.slice(0, index);
          setPageTokens(previous);
          await load(index - 1, previous);
          return;
        }

        setItems(nextItems);
        setNextPageToken(nextPage);
        setPageIndex(index);
        setPageTokens(tokens);
      } catch (error) {
        console.error(error);
        onError(error);
      } finally {
        setLoading(false);
      }
    },
    [appId, onError, pageSize, route],
  );

  const reload = React.useCallback(() => {
    return load(pageIndex, pageTokens);
  }, [load, pageIndex, pageTokens]);

  const reset = React.useCallback(() => {
    return load(0, [undefined]);
  }, [load]);

  const goPrevious = React.useCallback(() => {
    if (pageIndex <= 0) {
      return;
    }

    return load(pageIndex - 1, pageTokens);
  }, [load, pageIndex, pageTokens]);

  const goNext = React.useCallback(() => {
    if (!nextPageToken) {
      return;
    }

    const nextIndex = pageIndex + 1;
    const tokens = pageTokens[nextIndex]
      ? pageTokens
      : [...pageTokens, nextPageToken];

    return load(nextIndex, tokens);
  }, [load, nextPageToken, pageIndex, pageTokens]);

  const loadRef = React.useRef(load);
  loadRef.current = load;

  React.useEffect(() => {
    void loadRef.current(0, [undefined]);
  }, [appId, pageSize, route]);

  return {
    items,
    loading,
    page: pageIndex + 1,
    hasPrevious: pageIndex > 0,
    hasNext: Boolean(nextPageToken),
    reload,
    reset,
    goPrevious,
    goNext,
  };
}
