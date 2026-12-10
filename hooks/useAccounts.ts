import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createTradingAccount,
  getAllTradingAccounts,
  getTradingAccounts,
} from "@/services/accounts.service";
import { useUserDetail } from "@/hooks/useUser";
import type { TradingAccountsParams } from "@/types/accounts";

export const tradingAccountKeys = {
  all: ["trading-accounts"] as const,
  user: (userId: string) => ["trading-accounts", userId] as const,
  allForUser: (userId: string) =>
    [...tradingAccountKeys.user(userId), "all"] as const,
  paginatedForUser: (userId: string, params: TradingAccountsParams) =>
    [
      ...tradingAccountKeys.user(userId),
      "paginated",
      params.page,
      params.pageSize,
    ] as const,
};

export function useAllTradingAccounts() {
  const userId = useUserDetail().data?.data.id;

  return useQuery({
    queryKey: tradingAccountKeys.allForUser(userId ?? "anonymous"),
    queryFn: getAllTradingAccounts,
    enabled: Boolean(userId),
  });
}

export function useTradingAccounts(params: TradingAccountsParams) {
  const userId = useUserDetail().data?.data.id;

  return useQuery({
    queryKey: tradingAccountKeys.paginatedForUser(
      userId ?? "anonymous",
      params,
    ),
    queryFn: () => getTradingAccounts(params),
    enabled: Boolean(userId),
  });
}

export function useCreateTradingAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createTradingAccount,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: tradingAccountKeys.all,
      });
    },
  });
}
