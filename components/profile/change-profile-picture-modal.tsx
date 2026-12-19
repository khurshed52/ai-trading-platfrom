
"use client";

import { useState } from "react";

import {
  ArrowRightOutlined,
  CameraOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";

import { App, Avatar, Modal } from "antd";

import { FileUpload } from "@/components/common/file-upload";
import { useUpdateProfile } from "@/hooks/useUser";

type ChangeProfilePictureModalProps = {
  open: boolean;
  onClose: () => void;
  currentImageUrl?: string | null;
  initials?: string;
};

export function ChangeProfilePictureModal({
  open,
  onClose,
  currentImageUrl,
  initials = "TP",
}: ChangeProfilePictureModalProps) {
  const { message } = App.useApp();

  const [fileKey, setFileKey] = useState<string | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [isUploading, setIsUploading] = useState(false);

  const {
    mutateAsync: updateProfile,
    isPending: isUpdating,
  } = useUpdateProfile();

  const isBusy = isUploading || isUpdating;

  const resetModal = () => {
    setFileKey(null);
    setPreviewUrl(null);
    setIsUploading(false);
  };

  const handleClose = () => {
    if (isBusy) return;

    resetModal();
    onClose();
  };

  const handleSave = async () => {
    if (!fileKey || isBusy) return;

    try {
      await updateProfile({
        profileImageKey: fileKey,
      });

      message.success("Profile picture updated successfully.");

      resetModal();
      onClose();
    } catch (error) {
      message.error(
        error instanceof Error
          ? error.message
          : "Failed to update profile picture.",
      );
    }
  };

  return (
    <Modal
      title={
        <div>
          <h3 className="m-0 text-lg font-bold text-slate-900">
            Change profile picture
          </h3>

          <p className="mb-0 mt-1 text-sm font-normal text-slate-500">
            Preview your new picture before saving.
          </p>
        </div>
      }
      open={open}
      onCancel={handleClose}
      onOk={handleSave}
      okText="Save changes"
      cancelText="Cancel"
      confirmLoading={isUpdating}
      okButtonProps={{
        disabled: !fileKey || isBusy,
      }}
      cancelButtonProps={{
        disabled: isBusy,
      }}
      closable={!isBusy}
      maskClosable={!isBusy}
      keyboard={!isBusy}
      destroyOnHidden
      centered
      width={540}
    >
      <div className="flex flex-col gap-4 py-4">
        {/* Profile picture comparison */}
        <div className="rounded-2xl border border-blue-100 bg-[linear-gradient(120deg,#ffffff_0%,#f8fbff_50%,#eff6ff_100%)] px-3 py-5">
          <div className="flex items-center justify-center gap-4 sm:gap-8">
            {/* Current profile picture */}
            <div className="flex min-w-0 flex-col items-center gap-3">
              <div className="rounded-full border-[3px] border-white shadow-md">
                <Avatar
                  key={currentImageUrl ?? "current-initials"}
                  size={96}
                  src={currentImageUrl || undefined}
                  alt="Current profile picture"
                  style={{
                    backgroundColor: "#dbeafe",
                    color: "#2563eb",
                    fontSize: 28,
                    fontWeight: 700,
                  }}
                >
                  {initials}
                </Avatar>
              </div>

              <span className="text-xs font-medium text-slate-500">
                Current picture
              </span>
            </div>

            {/* Comparison arrow */}
            <ArrowRightOutlined className="shrink-0 text-lg text-slate-400" />

            {/* New profile picture */}
            <div className="flex min-w-0 flex-col items-center gap-3">
              <div
                className={`rounded-full border-[3px] ${
                  previewUrl
                    ? "border-blue-500 shadow-[0_0_0_4px_rgba(59,130,246,0.1)]"
                    : "border-dashed border-blue-200"
                }`}
              >
                <Avatar
                  key={previewUrl ?? "new-placeholder"}
                  size={96}
                  src={previewUrl || undefined}
                  alt="New profile picture preview"
                  icon={
                    !previewUrl ? <CameraOutlined /> : undefined
                  }
                  style={{
                    backgroundColor: "#eff6ff",
                    color: "#93c5fd",
                    fontSize: 30,
                  }}
                />
              </div>

              <span
                className={`text-xs font-medium ${
                  previewUrl
                    ? "text-blue-600"
                    : "text-slate-500"
                }`}
              >
                New picture
              </span>
            </div>
          </div>
        </div>

        {/* Reusable file upload component */}
        <FileUpload
          category="PROFILE_IMAGE"
          maxSizeMB={2}
          allowedMimeTypes={[
            "image/jpeg",
            "image/png",
            "image/webp",
          ]}
          disabled={isUpdating}
          onUploadSuccess={(file) => {
            setFileKey(file.fileKey);
          }}
          onRemove={() => {
            setFileKey(null);
          }}
          onUploadingChange={setIsUploading}
          onPreviewChange={setPreviewUrl}
        />

        {/* Informational message */}
        <div className="flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-3">
          <InfoCircleOutlined className="mt-0.5 shrink-0 text-blue-500" />

          <p className="m-0 text-xs leading-5 text-slate-500">
            Your current profile picture will only be updated
            after you click{" "}
            <span className="font-semibold text-slate-700">
              Save changes.
            </span>
          </p>
        </div>
      </div>
    </Modal>
  );
}
