import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getUserDetail, updateProfile } from "@/services/user.services";


export function useUserDetail() {
  return useQuery({
    queryKey: ["user-detail"],
    queryFn: getUserDetail,

    staleTime: 10 * 60 * 1000,

    refetchInterval: (query) =>
      query.state.data?.data?.profileImageUrl
        ? 10 * 60 * 1000
        : false,

    refetchIntervalInBackground: false,

    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
}


export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateProfile,
    retry: false,

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["user-detail"],
      });
    },
  });
}
