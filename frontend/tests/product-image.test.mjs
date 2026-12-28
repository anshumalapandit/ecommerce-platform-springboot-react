import test from "node:test";
import assert from "node:assert/strict";
import { detectProductImageType, prepareProductImage, PRODUCT_IMAGE_MAX_BYTES } from "../src/utils/prepareProductImage.js";

const bytes = str => new Uint8Array(Buffer.from(str, "binary"));

test("detects true image formats without trusting the extension", () => {
  assert.equal(detectProductImageType(bytes("\xff\xd8\xff\xe0")), "image/jpeg");
  assert.equal(detectProductImageType(bytes("\x89PNG\r\n\x1a\n")), "image/png");
  assert.equal(detectProductImageType(bytes("RIFF\x00\x00\x00\x00WEBP")), "image/webp");
  assert.equal(detectProductImageType(bytes("\x00\x00\x00\x18ftypmif1\x00\x00\x00\x00avif")), "image/avif");
  assert.equal(detectProductImageType(bytes("<svg></svg>")), null);
  assert.equal(detectProductImageType(bytes("fake.jpg")), null);
});

test("rejects unsupported and oversized files before decoding", async () => {
  await assert.rejects(prepareProductImage(new File(["not an image"], "fake.jpg", {type: "image/jpeg"})), /valid JPEG/);
  await assert.rejects(prepareProductImage({ size: PRODUCT_IMAGE_MAX_BYTES + 1 }), /20 MB/);
  await assert.rejects(prepareProductImage(new File([], "empty.jpg")), /20 MB/);
});
