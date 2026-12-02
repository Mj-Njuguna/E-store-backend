export interface Billboard {
  id: string;
  label: string;
  imageUrl: string;
  /** Optional muted, looping video ("" = none); imageUrl is its poster. */
  videoUrl?: string;
  /** Optional version for phones ("" = phones show imageUrl). */
  mobileImageUrl?: string;
  createdAt: string | Date;
  updatedAt: string | Date;
  storeId: string;
}
