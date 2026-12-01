"use client"

import * as z from "zod"
import axios from "axios"
import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "react-hot-toast"
import { Trash } from "lucide-react"
import { Billboard } from "@/types"
import { useParams, useRouter } from "next/navigation"

import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Separator } from "@/components/ui/separator"
import { Heading } from "@/components/ui/heading"
import { AlertModal } from "@/components/modals/alert-modal"
import ImageUpload from "@/components/ui/image-upload"
import VideoUpload from "@/components/ui/video-upload"

const formSchema = z.object({
  label: z.string().trim().max(80, "Keep the name under 80 characters."),
  imageUrl: z.string().min(1, "Upload the banner image."),
  videoUrl: z.string(),
  mobileImageUrl: z.string(),
});

type BillboardFormValues = z.infer<typeof formSchema>

interface BillboardFormProps {
  initialData: Omit<Billboard, 'createdAt' | 'updatedAt'> | null;
};

export const BillboardForm: React.FC<BillboardFormProps> = ({
  initialData
}) => {
  const params = useParams();
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const title = initialData ? 'Edit billboard' : 'Create billboard';
  const description = initialData ? 'Edit a billboard.' : 'Add a new billboard';
  const toastMessage = initialData ? 'Billboard updated.' : 'Billboard created.';
  const action = initialData ? 'Save changes' : 'Create';

  const form = useForm<BillboardFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: initialData
      ? { label: initialData.label, imageUrl: initialData.imageUrl, videoUrl: initialData.videoUrl ?? '', mobileImageUrl: initialData.mobileImageUrl ?? '' }
      : { label: '', imageUrl: '', videoUrl: '', mobileImageUrl: '' }
  });

  const onSubmit = async (data: BillboardFormValues) => {
    try {
      setLoading(true);
      if (initialData) {
        await axios.patch(`/api/${params.storeId}/billboards/${params.billboardId}`, data);
      } else {
        await axios.post(`/api/${params.storeId}/billboards`, data);
      }
      router.refresh();
      router.push(`/${params.storeId}/billboards`);
      toast.success(toastMessage);
    } catch (error: any) {
      toast.error('Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const onDelete = async () => {
    try {
      setLoading(true);
      await axios.delete(`/api/${params.storeId}/billboards/${params.billboardId}`);
      router.refresh();
      router.push(`/${params.storeId}/billboards`);
      toast.success('Billboard deleted.');
    } catch (error: any) {
      toast.error(typeof error?.response?.data === 'string' && error.response.data ? error.response.data : "Couldn't delete the billboard. Try again.");
    } finally {
      setLoading(false);
      setOpen(false);
    }
  }

  return (
    <>
    <AlertModal 
      isOpen={open} 
      onClose={() => setOpen(false)}
      onConfirm={onDelete}
      loading={loading}
    />
     <div className="flex items-center justify-between">
        <Heading title={title} description={description} />
        {initialData && (
          <Button
            disabled={loading}
            variant="destructive"
            size="sm"
            onClick={() => setOpen(true)}
          >
            <Trash className="h-4 w-4" />
          </Button>
        )}
      </div>
      <Separator />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8 w-full">
          <FormField
              control={form.control}
              name="imageUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Banner image</FormLabel>
                  <p className="text-xs text-muted-foreground">Shown full width at the top of brand pages that use this billboard. The whole image always shows, never cropped. For an exact fit upload 2880 × 960 (3:1); narrower images get blurred sides on desktop. Keep any text large: on phones the banner is only about 120px tall. With a video, this image shows while it loads, and instead of it for people who turn off motion or use data saver.</p>
                  <FormControl>
                    <ImageUpload 
                      variant="billboard"
                      companionUrl={form.watch('mobileImageUrl')}
                      label={field.value ? "Replace image" : "Upload an Image"}
                      value={field.value ? [field.value] : []} 
                      disabled={loading} 
                      onChange={(url) => field.onChange(url)}
                      onRemove={() => field.onChange('')}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          <FormField
            control={form.control}
            name="mobileImageUrl"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Phone image <span className="font-normal text-muted-foreground">(optional)</span></FormLabel>
                <p className="text-xs text-muted-foreground">
                  Shown instead of the banner on phones. A wide banner is only about 120px tall there, so make a version
                  laid out for phones: 1080 × 720 (3:2) shows twice as tall, for example the logo and headline above the
                  product. Without one, phones show the whole banner, never cropped. With a phone image, the video only plays on larger screens.
                </p>
                <FormControl>
                  <ImageUpload
                    variant="phone"
                    label={field.value ? "Replace phone image" : "Upload a phone image"}
                    companionUrl={form.watch('imageUrl')}
                    value={field.value ? [field.value] : []}
                    disabled={loading}
                    onChange={(url) => field.onChange(url)}
                    onRemove={() => field.onChange('')}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="videoUrl"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Video <span className="font-normal text-muted-foreground">(optional)</span></FormLabel>
                <p className="text-xs text-muted-foreground">MP4 or WebM, up to 50 MB. 6 to 15 seconds works best: it plays muted, on a loop, only while the banner is on screen, and shoppers can pause it.</p>
                <FormControl>
                  <VideoUpload
                    value={field.value}
                    disabled={loading}
                    onChange={(url) => field.onChange(url)}
                    onRemove={() => field.onChange('')}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="md:grid md:grid-cols-3 gap-8">
            <FormField
              control={form.control}
              name="label"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name (optional)</FormLabel>
                  <FormControl>
                    <Input disabled={loading} placeholder="e.g. Jordan drop, March" {...field} />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">Only you see this. It&apos;s never shown on the store.</p>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <Button disabled={loading} className="ml-auto" type="submit">
            {action}
          </Button>
        </form>
      </Form>
    </>
  );
};
