/**
 * An order the assistant has prepared for the customer to confirm.
 * Shared by the server (which builds it) and the chat panel (which shows it).
 * It carries no authority: confirming goes through the normal checkout,
 * which re-checks the bundle, price and balance on the server.
 */
export type OrderCard = {
  id: string;
  network: "MTN" | "Telecel" | "AirtelTigo";
  bundleId: string;
  bundleName: string; // as saved on the bundle, e.g. "5GB" or "5"
  label: string; // for display, e.g. "MTN 5GB"
  price: number; // bundle price in GH₵
  phone: string; // 10-digit, e.g. 0241234567
  payment: "wallet" | "paystack";
  // Paystack only: total including the 2% processing fee, as on /buy.
  total: number;
};

// Cards travel inside the text stream between two record-separator characters.
export const CARD_MARK = "\u001e";

export function encodeCard(card: OrderCard) {
  return `${CARD_MARK}${JSON.stringify(card)}${CARD_MARK}`;
}

/** Splits streamed text into visible text and any complete order cards. */
export function extractCards(raw: string): { text: string; cards: OrderCard[] } {
  const cards: OrderCard[] = [];
  const parts = raw.split(CARD_MARK);
  let text = "";
  parts.forEach((part, i) => {
    if (i % 2 === 0) {
      text += part;
      return;
    }
    // An odd part with no closing mark yet is a card still arriving: hide it.
    if (i === parts.length - 1) return;
    try {
      cards.push(JSON.parse(part) as OrderCard);
    } catch {
      // ignore a broken card
    }
  });
  return { text, cards };
}
