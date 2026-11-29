import * as z from "zod";

/**
 * Delivery: the options a store offers at checkout, and the couriers behind
 * them. Couriers are adapters: each says what it needs from the shopper and
 * which steps an order goes through after payment. A courier with an API
 * (Jumia, once the store has credentials) can add `createShipment` to book
 * the parcel and return its tracking; until then the owner enters tracking
 * by hand in the admin. Adding a courier = one entry in COURIERS.
 */

/** Steps after payment, in order. "" = not paid yet. */
export type Fulfillment = "to_pack" | "dispatched" | "ready" | "delivered" | "collected";

export const FULFILLMENT_LABELS: Record<Fulfillment, string> = {
  to_pack: "To pack",
  dispatched: "On its way",
  ready: "Ready to collect",
  delivered: "Delivered",
  collected: "Collected",
};

/** What the shopper must give at checkout. */
export type Destination = "station" | "address" | "none";

export type CourierAdapter = {
  id: string;
  name: string;
  /** Default for new options using this courier. */
  destination: Destination;
  /** The steps after "to_pack", in order; the last one completes the order. */
  steps: Exclude<Fulfillment, "to_pack">[];
  /** Whether dispatching asks for a tracking code. */
  tracking: boolean;
  /** Book the parcel with the courier's API (optional; manual tracking otherwise). */
  createShipment?: (order: { id: string; deliveryName: string; deliveryPhone: string; deliveryAddress: string }) => Promise<{ trackingCode: string; trackingUrl: string }>;
};

export const COURIERS: Record<string, CourierAdapter> = {
  jumia: { id: "jumia", name: "Jumia", destination: "station", steps: ["dispatched", "ready", "collected"], tracking: true },
  rider: { id: "rider", name: "Own rider", destination: "address", steps: ["dispatched", "delivered"], tracking: false },
  courier: { id: "courier", name: "Other courier", destination: "address", steps: ["dispatched", "delivered"], tracking: true },
  pickup: { id: "pickup", name: "Collect in person", destination: "none", steps: ["ready", "collected"], tracking: false },
};

export const courierOf = (id: string): CourierAdapter => COURIERS[id] ?? COURIERS.courier;

/** The step after `current` for this courier, or null when the order is complete. */
export const nextStep = (courierId: string, current: string): Fulfillment | null => {
  const order: Fulfillment[] = ["to_pack", ...courierOf(courierId).steps];
  const i = order.indexOf(current as Fulfillment);
  return i >= 0 && i < order.length - 1 ? order[i + 1] : null;
};

export const isComplete = (current: string) => current === "delivered" || current === "collected";

export const deliveryOptionSchema = z.object({
  id: z.string().trim().min(1).max(40),
  label: z.string().trim().min(2, "Name the option").max(60),
  courier: z.string().refine((v) => v in COURIERS, "Choose a courier"),
  fee: z.coerce.number().int("Whole shillings").min(0).max(100000),
  eta: z.string().trim().max(60),
  destination: z.enum(["station", "address", "none"]),
  enabled: z.boolean(),
});

export type DeliveryOption = z.infer<typeof deliveryOptionSchema>;

export const deliveryOptionsSchema = z
  .array(deliveryOptionSchema)
  .max(12)
  .superRefine((rows, ctx) => {
    const ids = new Set<string>();
    rows.forEach((r, i) => {
      if (ids.has(r.id)) ctx.addIssue({ code: "custom", path: [i, "id"], message: "Duplicate option" });
      ids.add(r.id);
    });
  });

/** The store's options; anything unreadable is dropped rather than breaking checkout. */
export const parseDeliveryOptions = (raw: string): DeliveryOption[] => {
  try {
    const parsed = deliveryOptionsSchema.safeParse(JSON.parse(raw || "[]"));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
};

/** Public shape for the storefront: enabled options only. */
export const publicDeliveryOptions = (raw: string) =>
  parseDeliveryOptions(raw)
    .filter((o) => o.enabled)
    .map(({ id, label, courier, fee, eta, destination }) => ({ id, label, courier, fee, eta, destination }));

/** What the shopper sends at checkout. */
export const checkoutDeliverySchema = z.object(
  {
  optionId: z.string().min(1, "Choose how it gets to you"),
  name: z.string().trim().min(2, "Enter the name for the delivery").max(80),
  phone: z.string().trim().min(9, "Enter a phone number for the delivery").max(20),
  address: z.string().trim().max(200).default(""),
  },
  { required_error: "Choose how it gets to you", invalid_type_error: "Choose how it gets to you" }
);

export const DESTINATION_PROMPT: Record<Destination, string> = {
  station: "Pick-up station or town",
  address: "Delivery address",
  none: "",
};
