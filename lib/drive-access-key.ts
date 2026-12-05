import { createHmac } from "node:crypto";

export function hashDriveAccessKey(accessKey: string) {
  const secret = process.env.SESSION_SECRET || "clashhire-drive-key-hash-dev";
  return createHmac("sha256", secret).update(accessKey.trim()).digest();
}
