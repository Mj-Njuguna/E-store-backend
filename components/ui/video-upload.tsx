"use client";

import { useEffect, useState } from "react";
import { CldUploadWidget } from "next-cloudinary";
import { Film, Trash } from "lucide-react";

import { Button } from "@/components/ui/button";
import { discardUpload } from "@/lib/discard-upload";
import { useParams } from "next/navigation";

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
  const [ratio, setRatio] = useState<number | null>(null);
  const params = useParams();
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return (
    <div>
      {value && (
        // Desktop, as shoppers see it: the video's own shape, at most 1360:512 (storefront billboard rules).
        <div
          style={{ aspectRatio: String(Math.max(ratio ?? 3, 1360 / 512)) }}
          className="relative mb-4 w-full overflow-hidden bg-black outline outline-1 -outline-offset-1 outline-foreground"
        >
          <video
            src={value}
            muted
            loop
            autoPlay
            playsInline
            onLoadedMetadata={(e) => e.currentTarget.videoWidth && setRatio(e.currentTarget.videoWidth / e.currentTarget.videoHeight)}
            className="h-full w-full object-contain"
            aria-label="Video preview"
          />
          <div className="absolute right-2 top-2">
            <Button type="button" onClick={() => { onRemove(); discardUpload(params.storeId, value); }} variant="destructive" size="sm" disabled={disabled} aria-label="Remove video">
              <Trash className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
      <CldUploadWidget
        uploadPreset="xyjlqusk"
        options={{ resourceType: "video", clientAllowedFormats: ["mp4", "webm", "mov"], maxFileSize: 50_000_000, multiple: false }}
        onUpload={(result: any) => {
          // The video being replaced goes from Cloudinary, if it was never saved.
          discardUpload(params.storeId, value);
          onChange(result.info.secure_url);
        }}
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
