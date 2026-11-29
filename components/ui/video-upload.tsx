"use client";

import { useEffect, useState } from "react";
import { CldUploadWidget } from "next-cloudinary";
import { Film, Trash } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * One short video to Cloudinary (same upload preset as images). Shows the
 * video muted and looping, as shoppers will see it.
 */
const VideoUpload = ({
  value,
  onChange,
  onRemove,
  disabled,
}: {
  value: string;
  onChange: (url: string) => void;
  onRemove: () => void;
  disabled?: boolean;
}) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return (
    <div>
      {value && (
        <div className="relative mb-4 aspect-[3/1] w-full max-w-xl overflow-hidden border border-border bg-black">
          <video src={value} muted loop autoPlay playsInline className="h-full w-full object-cover" aria-label="Video preview" />
          <div className="absolute right-2 top-2">
            <Button type="button" onClick={onRemove} variant="destructive" size="sm" disabled={disabled} aria-label="Remove video">
              <Trash className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
      <CldUploadWidget
        uploadPreset="xyjlqusk"
        options={{ resourceType: "video", clientAllowedFormats: ["mp4", "webm", "mov"], maxFileSize: 50_000_000, multiple: false }}
        onUpload={(result: any) => onChange(result.info.secure_url)}
      >
        {({ open }) => (
          <Button type="button" variant="secondary" disabled={disabled} onClick={() => open()}>
            <Film className="mr-2 h-4 w-4" />
            {value ? "Replace video" : "Upload a video"}
          </Button>
        )}
      </CldUploadWidget>
    </div>
  );
};

export default VideoUpload;
