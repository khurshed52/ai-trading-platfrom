import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { getFundsTransactions } from "@/services/transactions.service";
import { useUserDetail } from "@/hooks/useUser";
import type { TransactionsParams } from "@/types/transactions";

export const fundTransactionKeys = {
  all: ["funds-transactions"] as const,
  user: (userId: string) => ["funds-transactions", userId] as const,
  listForUser: (userId: string, params: TransactionsParams) =>
    [
      ...fundTransactionKeys.user(userId),
      "list",
      params.page,
      params.pageSize,
      params.filters,
    ] as const,
};

export function useFundsTransactions(
  params: TransactionsParams,
  options: { keepPreviousData?: boolean } = {},
) {
  const userId = useUserDetail().data?.data.id;

  return useQuery({
    queryKey: fundTransactionKeys.listForUser(userId ?? "anonymous", params),
    queryFn: () => getFundsTransactions(params),
    enabled: Boolean(userId),
    placeholderData:
      options.keepPreviousData === false ? undefined : keepPreviousData,
  });
}
