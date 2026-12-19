
import { useMutation } from "@tanstack/react-query";

import { uploadFile } from "@/services/file-upload.services";

export function useFileUpload() {
  return useMutation({
    mutationFn: uploadFile,
    retry: false,
  });
}
