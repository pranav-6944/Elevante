import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({
  // Zero-dependency Workers config: runs cleanly on Cloudflare Free Tier (Workers + D1)
  // without requiring R2 activation upfront. Add r2IncrementalCache if R2 is enabled later.
});
