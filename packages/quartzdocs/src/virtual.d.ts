declare module "virtual:quartzdocs/site" {
  const site: import("./types.ts").SiteData;
  export default site;
}

declare module "virtual:quartzdocs/meta" {
  /** Page URL → its description and outline, loaded on demand. */
  const meta: Record<string, () => Promise<{ default: import("./types.ts").PageMeta }>>;
  export default meta;
}

declare module "virtual:quartzdocs/search" {
  const entries: import("./types.ts").SearchEntry[];
  export default entries;
}
