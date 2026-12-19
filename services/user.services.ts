import { internalApiFetch } from "@/lib/api";

export type UserDetail = {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  profileImageUrl: string | null;
  status: string;
  permissions: {
    withdrawalAllowed: boolean;
  };
  restrictions: {
    withdrawalAllowedAt: string | null;
  };
  createdAt: string;
  updatedAt: string;
  lastSeenAt?: string | null;
  customer_FirstName?: string;
  customer_MiddleName?: string;
  customer_LastName?: string;
  customer_SID?: string;
  customer_Status?: string;
  user_Email?: string;
  customer: {
    id: string;
    customerFirstName: string;
    customerLastName: string;
    customerNationality: string;
    phoneNumber: string;
    isActive: boolean;
    sid: string;
    createdAt: string;
    updatedAt: string;
  };
};

export type UpdateProfilePayload = {
  profileImageKey: string;
};

export type UpdateProfileResponse = {
  profileImageKey: string;
};


export function getUserDetail() {
  return internalApiFetch<UserDetail>("/api/backend/profile");
}

export function updateProfile(payload: UpdateProfilePayload) {
  return internalApiFetch<UpdateProfileResponse>(
    "/api/backend/profile",
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}