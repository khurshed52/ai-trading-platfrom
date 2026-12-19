
import { internalApiFetch } from "@/lib/api";

export type FileCategory = "PROFILE_IMAGE";

export type FileUploadResponse = {
  fileId: string;
  fileName: string;
  fileKey: string;
  mimeType: string;
  size: number;
  category: FileCategory;
};

export type FileUploadPayload = {
  file: File;
  category: FileCategory;
};

export function uploadFile({
  file,
  category,
}: FileUploadPayload) {
  const formData = new FormData();

  formData.append("file", file);
  formData.append("category", category);

  return internalApiFetch<FileUploadResponse>(
    "/api/backend/misc/fileUpload",
    {
      method: "POST",
      body: formData,
    },
  );
}
