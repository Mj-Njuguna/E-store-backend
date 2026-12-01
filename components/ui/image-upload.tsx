"use client";

import { CldUploadWidget } from 'next-cloudinary';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import Image from 'next/image';
import { ImagePlus, Trash } from 'lucide-react';

import { BillboardPreview, PhoneImagePreview } from '@/components/billboard-preview';
import { discardUpload } from '@/lib/discard-upload';
import { useParams } from 'next/navigation';

interface ImageUploadProps {
  disabled?: boolean;
  onChange: (value: string) => void;
  onRemove: (value: string) => void;
  value: string[];
  /**
   * "logo": shows the whole image, uncropped, on a checkerboard so transparency is visible.
   * "billboard": full-width desktop and phone previews drawn the way the storefront shows banners.
   * "phone": a billboard's optional phone image, previewed at phone width.
   */
  variant?: "photo" | "logo" | "billboard" | "phone";
  /** billboard: the phone image, shown in the phone preview. phone: the banner, for comparison. */
  companionUrl?: string;
  label?: string;
}

const ImageUpload: React.FC<ImageUploadProps> = ({
  disabled,
  onChange,
  onRemove,
  value,
  variant = "photo",
  label = "Upload an Image",
  companionUrl,
}) => {
  const [isMounted, setIsMounted] = useState(false);
  const params = useParams();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const onUpload = (result: any) => {
    // One-image fields (billboard, logo): the upload being replaced goes, if it was never saved.
    if (variant !== "photo") value.forEach((old) => discardUpload(params.storeId, old));
    onChange(result.info.secure_url);
  };

  const remove = (url: string) => {
    onRemove(url);
    // Gone from Cloudinary only if nothing saved uses it (an upload that was never saved).
    discardUpload(params.storeId, url);
  };

  if (!isMounted) {
    return null;
  }

  return ( 
    <div>
      {variant === "billboard" && value.map((url) => (
        <div key={url} className="relative mb-4">
          {/* On the desktop preview's corner (the phone preview takes the last 11rem + gap). */}
          <div className="absolute right-2 top-2 z-10 lg:right-[12.5rem]">
            <Button type="button" onClick={() => remove(url)} variant="destructive" size="sm" aria-label="Remove image">
              <Trash className="h-4 w-4" />
            </Button>
          </div>
          <BillboardPreview url={url} phoneUrl={companionUrl || undefined} />
        </div>
      ))}
      {variant === "phone" && value.map((url) => (
        <div key={url} className="relative mb-4 w-fit">
          {/* On the phone preview's corner (it is 15rem wide; the note sits beside it). */}
          <div className="absolute left-[12.5rem] top-2 z-10">
            <Button type="button" onClick={() => remove(url)} variant="destructive" size="sm" aria-label="Remove phone image">
              <Trash className="h-4 w-4" />
            </Button>
          </div>
          <PhoneImagePreview url={url} bannerUrl={companionUrl || undefined} />
        </div>
      ))}
      <div className={variant === "billboard" || variant === "phone" ? "hidden" : "mb-4 flex items-center gap-4"}>
        {variant !== "billboard" && variant !== "phone" && value.map((url) => (
          <div
            key={url}
            className={
              variant === "logo"
                ? "relative h-[120px] w-[240px] overflow-hidden border border-border bg-[length:16px_16px] bg-[conic-gradient(#e5e5e5_25%,#fff_0_50%,#e5e5e5_0_75%,#fff_0)]"
                : "relative w-[200px] h-[200px] rounded-md overflow-hidden"
            }
          >
            <div className="z-10 absolute top-2 right-2">
              <Button type="button" onClick={() => remove(url)} variant="destructive" size="sm">
                <Trash className="h-4 w-4" />
              </Button>
            </div>
            <Image
              fill
              sizes="240px"
              className={variant === "logo" ? "object-contain p-3" : "object-cover"}
              alt="Image"
              src={url}
            />
          </div>
        ))}
      </div>
      <CldUploadWidget onUpload={onUpload} uploadPreset="xyjlqusk">
        {({ open }) => {
          const onClick = () => {
            open();
          };

          return (
            <Button 
              type="button" 
              disabled={disabled} 
              variant="secondary" 
              onClick={onClick}
            >
              <ImagePlus className="h-4 w-4 mr-2" />
              {label}
            </Button>
          );
        }}
      </CldUploadWidget>
    </div>
  );
}
 
export default ImageUpload;
