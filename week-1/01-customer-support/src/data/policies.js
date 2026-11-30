export const COMPANY_POLICIES = Object.freeze([
  "Returns are accepted within seven days of delivery.",
  "Refunds take five to seven business days after approval.",
  "Damaged products are eligible for replacement after verification.",
  "Orders may be cancelled only before shipment.",
]);

export const TONE_GUIDELINES = Object.freeze({
  professional:
    "Clear, courteous, composed, and businesslike. Avoid slang or overly casual phrasing.",
  friendly:
    "Warm, approachable, and reassuring while remaining respectful and accurate.",
  apologetic:
    "Empathetic and sincerely sorry for the inconvenience, without over-promising or accepting unauthorized liability.",
});

export const ALLOWED_TONES = Object.freeze(Object.keys(TONE_GUIDELINES));
