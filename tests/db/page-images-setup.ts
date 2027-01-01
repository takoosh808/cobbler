import sharp from "sharp";
import { expect, vi } from "vitest";
import {
  addImageWith,
  listImagesWith,
} from "../../src/features/08-page-images/images";
import {
  getOwnPageWith,
  savePageWith,
  setPageVisibilityWith,
} from "../../src/features/07-public-pages/owning";
import { place } from "../image-bytes";
import { administrator, member, runSql, stackConfig } from "./stack";

export const done = { ok: true, value: null };

const sample = sharp({
  create: { width: 3, height: 2, channels: 3, background: "red" },
});
export const photo = await sample.clone().jpeg().withExif({
  IFD0: { ImageDescription: place },
}).toBuffer();
export const logoPng = await sample.clone().png().toBuffer();

export const shop = {
  trade: "food",
  story: "We bake bread.",
  goods: "Bread.",
  address: "12 Elm Street",
  openingHours: "Daily.",
};

export async function vendorWithPage() {
  const owner = await member("business");
  await savePageWith(owner.client, shop);
  await setPageVisibilityWith(owner.client, true);
  const own = await getOwnPageWith(owner.client);
  const pageId = own.ok && own.value ? own.value.id.value : "";
  const add = (kind: string, bytes: Uint8Array = photo) =>
    addImageWith(owner.client, administrator(), kind, bytes);
  const images = async () => {
    const listed = await listImagesWith(owner.client, pageId);
    return listed.ok ? listed.value : [];
  };
  return { ...owner, pageId, add, images };
}

export function storedFiles(ids: readonly string[]): string {
  return runSql(
    `select count(*) from storage.objects where bucket_id = 'page-images' and split_part(name, '.', 1) = any ('{${ids.join(",")}}');`,
  );
}

export function connectStorageToDatabase(): void {
  runSql(`
    delete from vault.secrets where name in ('storage_url', 'storage_key');
    select vault.create_secret('http://supabase_kong_cobbler:8000', 'storage_url');
    select vault.create_secret('${stackConfig.secretKey}', 'storage_key');
  `);
}

export async function filesDeleted(ids: readonly string[]): Promise<void> {
  await vi.waitFor(
    () => {
      runSql("select public.purge_removed_images();");
      expect(storedFiles(ids)).toBe("0");
    },
    { timeout: 20_000, interval: 500 },
  );
}
