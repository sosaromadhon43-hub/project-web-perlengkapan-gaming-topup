export type CheckoutFields = {
  recipient: string;
  phone: string;
  address: string;
};

export type CheckoutFieldErrors = Partial<Record<keyof CheckoutFields, string>>;

export const PHONE_REGEX = /^(\+62|62|0)8[0-9]{7,12}$/;

export function validateCheckoutFields(
  fields: CheckoutFields,
  options: { requireShipping?: boolean } = {}
): CheckoutFieldErrors {
  const errors: CheckoutFieldErrors = {};
  const recipient = fields.recipient.trim();
  const phone = fields.phone.trim();
  const address = fields.address.trim();

  if (recipient.length < 3 || recipient.length > 100) {
    errors.recipient = "Nama penerima harus 3-100 karakter.";
  }
  if (options.requireShipping !== false) {
    if (!PHONE_REGEX.test(phone)) {
      errors.phone = "No. HP harus berformat 08xxxxxxx, 628xxxxxxx, atau +628xxxxxxx.";
    }
    if (address.length < 15 || address.length > 5000) {
      errors.address = "Alamat pengiriman minimal 15 karakter.";
    }
  }

  return errors;
}
