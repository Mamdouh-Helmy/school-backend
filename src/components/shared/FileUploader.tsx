"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Upload } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { uploadSchoolFile, type UploadedFileResult } from "@/lib/api";
import { AttachmentPreview, type NoticeAttachment } from "@/components/shared/MediaCards";
import { NotebookMiniPencilSvg } from "@/components/shared/NotebookLoader";

interface FileUploaderProps {
  kind?: "image" | "video" | "document";
  accept?: string;
  /** رفع أكتر من ملف مرة واحدة */
  multiple?: boolean;
  onUploaded: (result: UploadedFileResult) => void;
  /** لو اتبعتت: المعاينة بتتعرض من الأب (ومعاها زرار الحذف لو onRemove موجود) */
  value?: NoticeAttachment[];
  onRemove?: (index: number) => void;
}

function toAttachment(r: UploadedFileResult, fallbackName: string): NoticeAttachment {
  const x = r as unknown as { url: string; title?: string; name?: string; fileName?: string; originalName?: string };
  return { url: x.url, title: x.title || x.originalName || x.fileName || x.name || fallbackName };
}

export function FileUploader({ kind, accept, multiple = false, onUploaded, value, onRemove }: FileUploaderProps) {
  const { lang, t } = useLanguage();
  const ar = lang === "ar";
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [local, setLocal] = useState<NoticeAttachment[]>([]);

  async function uploadFiles(files: File[]) {
    if (!files.length) return;
    setError(null);
    setUploading(true);
    try {
      for (const file of multiple ? files : files.slice(0, 1)) {
        const result = await uploadSchoolFile(file, kind);
        if (!value) setLocal((prev) => [...prev, toAttachment(result, file.name)]);
        onUploaded(result);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorGeneric);
    } finally {
      setUploading(false);
    }
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    void uploadFiles(files);
  }

  function handleDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragging(false);
    if (uploading) return;
    void uploadFiles(Array.from(e.dataTransfer.files ?? []));
  }

  const preview = value ?? local;

  return (
    <div className="fu">
      <label
        className={`fu-drop ${dragging ? "is-drag" : ""} ${uploading ? "is-busy" : ""}`}
        onDragOver={(e) => { e.preventDefault(); if (!uploading) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <span className="fu-ico" aria-hidden="true">
          {uploading ? <NotebookMiniPencilSvg size={24} /> : <Upload size={20} />}
        </span>
        <span className="fu-text">
          <strong>{uploading ? t.common.uploading : t.common.chooseFile}</strong>
          <small>{ar ? "أو اسحب الملفات وأفلتها هنا" : "or drag and drop files here"}</small>
        </span>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={uploading}
          onChange={handleChange}
          className="fu-input"
        />
      </label>

      {error && <div className="fu-error" role="alert">{error}</div>}

      <AttachmentPreview
        items={preview}
        onRemove={
          onRemove
            ? (i) => {
                if (!value) setLocal((prev) => prev.filter((_, idx) => idx !== i));
                onRemove(i);
              }
            : undefined
        }
      />
    </div>
  );
}