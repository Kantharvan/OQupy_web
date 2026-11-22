import { z } from "zod";

export const CATALOG = "urn:oqupy:discovery:1";
export const dateSchema = z.iso.date();
export const contextSchema = z.object({
  location: z.string().max(100).default(""),
  activity: z.enum(["", "Dance", "Music", "Yoga", "Fitness", "Art"]).default(""),
  maxPrice: z.number().positive().max(1000000).nullable().default(null),
  people: z.number().int().positive().max(10000).nullable().default(null),
  date: dateSchema.or(z.literal("")).default(""),
  evening: z.boolean().default(false),
  mirrors: z.boolean().default(false),
  duration: z.number().min(0.5).max(24).multipleOf(0.5).default(1),
}).strict();
export type DiscoveryContext = z.infer<typeof contextSchema>;
export const requestSchema = z.object({
  message: z.string().trim().max(1000),
  context: contextSchema,
}).strict();
export const studioSchema = z.object({
  id: z.string().min(1).max(200), name: z.string().min(1).max(200),
  location: z.string().max(500), price: z.string().max(100),
  type: z.array(z.enum(["Dance", "Music", "Yoga", "Fitness", "Art"])),
  amenities: z.array(z.string().max(200)).max(100),
});
export const slotSchema = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const componentSchema = z.discriminatedUnion("component", [
  z.object({ id: z.literal("root"), component: z.literal("Column"), children: z.array(z.string()).max(14) }).strict(),
  z.object({ id: z.string(), component: z.literal("FilterBar"), context: contextSchema }).strict(),
  z.object({ id: z.string(), component: z.literal("Notice"), text: z.string().max(2000) }).strict(),
  z.object({ id: z.string(), component: z.literal("StudioOption"), studio: studioSchema,
    slots: z.array(slotSchema).max(48), availability: z.enum(["unchecked", "checked", "unavailable"]),
  }).strict(),
]);
export const responseSchema = z.object({
  context: contextSchema,
  messages: z.tuple([
    z.object({ version: z.literal("v0.9.1"), createSurface: z.object({ surfaceId: z.literal("discovery"), catalogId: z.literal(CATALOG) }).strict() }).strict(),
    z.object({ version: z.literal("v0.9.1"), updateComponents: z.object({ surfaceId: z.literal("discovery"), components: z.array(componentSchema).max(15) }).strict() }).strict(),
  ]),
}).strict().superRefine((value, ctx) => {
  const components = value.messages[1].updateComponents.components;
  const root = components.find(c => c.id === "root");
  const ids = components.map(c => c.id);
  if (new Set(ids).size !== ids.length || root?.component !== "Column" ||
      root.children.length !== components.length - 1 || new Set(root.children).size !== root.children.length ||
      root.children.some(id => id === "root" || !ids.includes(id)) || components.some(c => c.id !== "root" && c.component === "Column")) {
    ctx.addIssue({ code: "custom", message: "Invalid discovery component tree" });
  }
});
export type DiscoveryResponse = z.infer<typeof responseSchema>;
