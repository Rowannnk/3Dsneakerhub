import { z } from "zod";
import { VIEWS } from "./catalog";

/** What a seller can still change after publishing. */
export const editSchema = z.object({
  size_us: z.coerce.number("Enter a US size.").min(1, "Enter a US size.").max(20, "Enter a US size up to 20.").multipleOf(0.5, "Use whole or half sizes."),
  price_thb: z.coerce.number("Enter a price.").int("Use a whole number for the price.").min(10, "The lowest price is ฿10.").max(900_000, "The highest price is ฿900,000."),
  description: z.string().trim().max(1000),
  defects: z.array(z.object({ view: z.enum(VIEWS), note: z.string().trim().min(1).max(200) })).max(12),
});
