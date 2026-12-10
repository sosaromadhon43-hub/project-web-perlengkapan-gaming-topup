export const SHIPPING_FLAT = 15000;

export type ShippableItem = { kind?: "product" | "topup"; sellerEmail?: string };

export type ShippingLine = {
  id: string;
  name: string;
  sellerEmail: string;
  price: number;
  quantity: number;
};

export function shippingSellerEmails(items: readonly ShippableItem[]): string[] {
  return Array.from(
    new Set(
      items
        .filter((item) => item.kind !== "topup" && item.sellerEmail)
        .map((item) => String(item.sellerEmail))
    )
  );
}

export function shippingForItems(items: readonly ShippableItem[]): number {
  return shippingSellerEmails(items).length * SHIPPING_FLAT;
}

export function shippingLines(items: readonly ShippableItem[]): ShippingLine[] {
  return shippingSellerEmails(items).map((sellerEmail, index) => ({
    id: `SHIPPING-${index + 1}`,
    name: `Ongkir - ${sellerEmail.slice(0, 40)}`,
    sellerEmail,
    price: SHIPPING_FLAT,
    quantity: 1,
  }));
}
