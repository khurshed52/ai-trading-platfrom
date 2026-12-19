
"use client";

import { useEffect, useRef, useState } from "react";

import {
  CloudUploadOutlined,
  DeleteOutlined,
  FileImageOutlined,
  CheckCircleFilled,
  CloseCircleFilled,
  ReloadOutlined,
} from "@ant-design/icons";

import { App, Button, Spin, Tooltip, Upload } from "antd";
import type { UploadFile, UploadProps } from "antd";

import { useFileUpload } from "@/hooks/useFileUpload";

import type {
  FileCategory,
  FileUploadResponse,
} from "@/services/file-upload.services";

const { Dragger } = Upload;

const DEFAULT_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const MIME_LABELS: Record<string, string> = {
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "image/webp": "WebP",
  "application/pdf": "PDF",
};

type FileUploadProps = {
  category: FileCategory;
  maxSizeMB?: number;
  allowedMimeTypes?: string[];
  disabled?: boolean;
  onUploadSuccess: (file: FileUploadResponse) => void;
  onRemove?: () => void;
  onUploadingChange?: (uploading: boolean) => void;
  onPreviewChange?: (previewUrl: string | null) => void;
};

function formatFileSize(bytes: number) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function FileUpload({
  category,
  maxSizeMB = 2,
  allowedMimeTypes = DEFAULT_MIME_TYPES,
  disabled = false,
  onUploadSuccess,
  onRemove,
  onUploadingChange,
  onPreviewChange,
}: FileUploadProps) {
  const { message } = App.useApp();

  const { mutateAsync, isPending } = useFileUpload();

  const [fileList, setFileList] = useState<UploadFile[]>([]);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [uploadStatus, setUploadStatus] = useState<
    "idle" | "uploading" | "success" | "error"
  >("idle");

  const [uploadError, setUploadError] = useState<string | null>(null);

  const uploadingRef = useRef(false);

  const isUploading = uploadStatus === "uploading" || isPending;

  const supportedFormats = allowedMimeTypes
    .map((type) => MIME_LABELS[type] || type)
    .join(", ");

  // Release the previous preview URL when replaced or unmounted.
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Validate the selected file before uploading.
  const beforeUpload: UploadProps["beforeUpload"] = (file) => {
    if (disabled || uploadingRef.current) {
      return Upload.LIST_IGNORE;
    }

    if (!allowedMimeTypes.includes(file.type)) {
      message.error(`Supported formats: ${supportedFormats}.`);
      return Upload.LIST_IGNORE;
    }

    if (file.size === 0) {
      message.error("The selected file is empty.");
      return Upload.LIST_IGNORE;
    }

    if (file.size > maxSizeMB * 1024 * 1024) {
      message.error(
        `File size must not exceed ${maxSizeMB} MiB.`,
      );

      return Upload.LIST_IGNORE;
    }

    return true;
  };

  // Common upload handler used for initial uploads and retries.
  const performUpload = async (file: File) => {
    if (uploadingRef.current || disabled) {
      throw new Error("File upload is currently unavailable.");
    }

    uploadingRef.current = true;

    setSelectedFile(file);

    // Generate the local image preview.
    const newPreviewUrl = file.type.startsWith("image/")
      ? URL.createObjectURL(file)
      : null;

    setPreviewUrl(newPreviewUrl);

    setUploadStatus("uploading");
    setUploadError(null);

    onUploadingChange?.(true);

    // Clear any previously uploaded file association.
    onRemove?.();

    // Share the preview with the parent component.
    onPreviewChange?.(newPreviewUrl);

    try {
      const response = await mutateAsync({
        file,
        category,
      });

      setUploadStatus("success");

      onUploadSuccess(response.data);

      // Success is displayed inline.
      // No duplicate success toast from this component.

      return response.data;
    } catch (error) {
      const normalizedError =
        error instanceof Error
          ? error
          : new Error("File upload failed.");

      setUploadStatus("error");
      setUploadError(normalizedError.message);

      throw normalizedError;
    } finally {
      uploadingRef.current = false;
      onUploadingChange?.(false);
    }
  };

  // Connect Ant Design Upload with our common upload API.
  const customRequest: UploadProps["customRequest"] = async ({
    file,
    onSuccess,
    onError,
  }) => {
    try {
      const response = await performUpload(file as File);

      onSuccess?.(response);
    } catch (error) {
      onError?.(
        error instanceof Error
          ? error
          : new Error("File upload failed."),
      );
    }
  };

  // Remove the selected file and clear the preview.
  const handleRemove = () => {
    if (uploadingRef.current || disabled) {
      return;
    }

    setFileList([]);
    setSelectedFile(null);
    setPreviewUrl(null);
    setUploadStatus("idle");
    setUploadError(null);

    onPreviewChange?.(null);
    onRemove?.();
  };

  // Retry a failed upload.
  const handleRetry = async () => {
    if (!selectedFile || uploadingRef.current || disabled) {
      return;
    }

    try {
      await performUpload(selectedFile);
    } catch {
      // Error is already displayed inside the file card.
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Drag and drop area */}
      <Dragger
        name="file"
        accept={allowedMimeTypes.join(",")}
        multiple={false}
        maxCount={1}
        disabled={disabled || isUploading}
        fileList={fileList}
        beforeUpload={beforeUpload}
        customRequest={customRequest}
        showUploadList={false}
        onChange={({ fileList: nextFileList }) => {
          setFileList(nextFileList.slice(-1));
        }}
        style={{
          background: "#f8fbff",
          borderColor: "#bfdbfe",
          borderRadius: 16,
        }}
      >
        <div className="flex flex-col items-center gap-3 px-4 py-5">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-blue-100 text-3xl text-blue-600">
            {isUploading ? (
              <Spin size="large" />
            ) : (
              <CloudUploadOutlined />
            )}
          </div>

          <div>
            <p className="m-0 text-sm font-medium text-slate-700">
              {isUploading ? (
                "Uploading file..."
              ) : (
                <>
                  <span className="font-semibold text-blue-600">
                    Click to browse
                  </span>
                  {" or drag and drop"}
                </>
              )}
            </p>

            <p className="mb-0 mt-2 text-xs text-slate-500">
              {supportedFormats} · Maximum {maxSizeMB} MiB
            </p>
          </div>
        </div>
      </Dragger>

      {/* Custom selected file card */}
      {selectedFile && (
        <div
          className={`flex items-center gap-3 rounded-xl border p-3 ${
            uploadStatus === "error"
              ? "border-red-200 bg-red-50/50"
              : "border-blue-100 bg-blue-50/40"
          }`}
        >
          {/* Local image thumbnail */}
          <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-blue-100 bg-blue-100 text-2xl text-blue-600">
            {previewUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={previewUrl}
                alt="Selected file preview"
                className="size-full object-cover"
              />
            ) : (
              <FileImageOutlined />
            )}
          </div>

          {/* File information */}
          <div className="min-w-0 flex-1">
            <p
              title={selectedFile.name}
              className="m-0 truncate text-sm font-semibold text-slate-800"
            >
              {selectedFile.name}
            </p>

            <p className="mb-0 mt-1 text-xs text-slate-500">
              {formatFileSize(selectedFile.size)}
            </p>

            {/* Upload status */}
            <div
              className="mt-1 flex items-center gap-1.5 text-xs"
              aria-live="polite"
            >
              {uploadStatus === "uploading" && (
                <span className="text-blue-600">
                  Uploading file...
                </span>
              )}

              {uploadStatus === "success" && (
                <span className="flex items-center gap-1.5 text-emerald-600">
                  <CheckCircleFilled />
                  Uploaded successfully
                </span>
              )}

              {uploadStatus === "error" && (
                <span className="flex items-center gap-1.5 text-red-600">
                  <CloseCircleFilled />
                  Upload failed
                </span>
              )}
            </div>

            {/* Upload error details */}
            {uploadError && (
              <p
                role="alert"
                className="mb-0 mt-1 break-words text-xs text-red-500"
              >
                {uploadError}
              </p>
            )}
          </div>

          {/* Always-visible file actions */}
          <div className="flex shrink-0 items-center gap-1">
            {uploadStatus === "error" && (
              <Tooltip title="Retry upload">
                <Button
                  type="text"
                  icon={<ReloadOutlined />}
                  aria-label="Retry upload"
                  disabled={disabled || isUploading}
                  onClick={handleRetry}
                  className="!text-blue-600"
                />
              </Tooltip>
            )}

            <Tooltip title="Remove selected file">
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
                aria-label="Remove selected file"
                disabled={disabled || isUploading}
                onClick={handleRemove}
                className="!rounded-lg !bg-red-50 hover:!bg-red-100"
              />
            </Tooltip>
          </div>
        </div>
      )}
    </div>
  );
}
