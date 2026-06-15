import { useEffect, useMemo, useRef } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";

import { toPatient } from "@/features/customers/utils";
import { listCustomers } from "#/platform/customers/server/list-customers";

export function usePatientList(query: {
  search: string;
  sortBy: "name" | "lastVisit" | "orderCount";
  sortDirection: "asc" | "desc";
  pageSize: number;
}) {
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const {
    data: customers,
    isPending,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useInfiniteQuery({
    queryKey: ["customers", { ...query, page: undefined }],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      listCustomers({
        data: {
          ...query,
          page: pageParam,
        },
      }),
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, page) => sum + page.rows.length, 0);
      return loaded < lastPage.total ? allPages.length + 1 : undefined;
    },
  });

  const customerPages = customers?.pages ?? [];
  const patients = useMemo(
    () => customerPages.flatMap((page) => page.rows).map(toPatient),
    [customerPages],
  );
  const customerTotal = customerPages[0]?.total ?? 0;

  useEffect(() => {
    const node = loadMoreRef.current;
    if (!node || !hasNextPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !isFetchingNextPage) {
          void fetchNextPage();
        }
      },
      { rootMargin: "160px" },
    );

    observer.observe(node);

    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, patients.length]);

  return {
    customerPages,
    customerTotal,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isPending,
    loadMoreRef,
    patients,
  };
}
