import { describe, expect, it } from "vitest";
import {
  decryptSensitiveField,
  encryptSensitiveField,
  maskSecret,
} from "@/lib/crypto";
import { fromMinorUnits, roundCurrency, toMinorUnits } from "@/lib/money";
import { buildS3ObjectKey, buildS3ObjectUrl } from "@/lib/s3";

describe("CRM Security & Financial Math Utilities", () => {
  it("encrypts and decrypts sensitive banking details with AES-256-GCM", () => {
    const account = "00918827364512";
    const encrypted = encryptSensitiveField(account);
    expect(encrypted).not.toContain(account);
    expect(encrypted.startsWith("v1:")).toBe(true);
    expect(decryptSensitiveField(encrypted)).toBe(account);
    expect(maskSecret(account, 4)).toBe("**********4512");
  });

  it("handles currency minor-unit conversions without floating-point drift", () => {
    expect(toMinorUnits(19.99)).toBe(1999);
    expect(fromMinorUnits(1999)).toBe(19.99);
    expect(roundCurrency(100.005)).toBe(100.01);
  });

  it("builds normalized S3 object keys and public URLs", () => {
    const key = buildS3ObjectKey({
      prefix: "ecommerce/crm/",
      folder: "/products/",
      contentType: "image/webp",
      fileName: "photo.jpg",
    });
    expect(key.startsWith("ecommerce/crm/products/")).toBe(true);
    expect(key.endsWith(".webp")).toBe(true);

    const prefixedKey = buildS3ObjectKey({
      prefix: "ecommerce/crm",
      folder: "ecommerce/crm/stores/logos",
      contentType: "application/pdf",
    });
    expect(prefixedKey.startsWith("ecommerce/crm/stores/logos/")).toBe(true);
    expect(prefixedKey.endsWith(".pdf")).toBe(true);

    expect(
      buildS3ObjectUrl("/ecommerce/crm/products/item.webp", {
        bucket: "my-shop-bucket",
        region: "ap-south-1",
      })
    ).toBe(
      "https://my-shop-bucket.s3.ap-south-1.amazonaws.com/ecommerce/crm/products/item.webp"
    );

    expect(
      buildS3ObjectUrl("ecommerce/crm/products/item.webp", {
        publicBaseUrl: "https://cdn.acmestore.dev/",
      })
    ).toBe("https://cdn.acmestore.dev/ecommerce/crm/products/item.webp");
  });
});
