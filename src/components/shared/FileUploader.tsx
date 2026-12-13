"use client";

import { useState, type ChangeEvent } from "react";
import { Upload } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { uploadSchoolFile, type UploadedFileResult } from "@/lib/api";

interface FileUploaderProps {
  kind?: "image" | "video" | "document";
  accept?: string;
  onUploaded: (result: UploadedFileResult) => void;
}

export function FileUploader({ kind, accept, onUploaded }: FileUploaderProps) {
  const { t } = useLanguage();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const result = await uploadSchoolFile(file, kind);
      onUploaded(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <div>
      <label className="btn-outline" style={{ cursor: uploading ? "wait" : "pointer" }}>
        <Upload size={16} />
        <span>{uploading ? t.common.uploading : t.common.chooseFile}</span>
        <input
          type="file"
          accept={accept}
          disabled={uploading}
          onChange={handleFileChange}
          style={{ display: "none" }}
        />
      </label>
      {error && (
        <div style={{ color: "#dc2626", fontSize: "0.78rem", marginTop: "0.35rem", fontWeight: 600 }}>
          {error}
        </div>
      )}
    </div>
  );
}
