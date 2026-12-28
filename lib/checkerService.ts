import type { HydratedDocument } from "mongoose";
import type { ICheckerOrder } from "@/models/CheckerOrder";
import {
  AgentPortalRejectedError,
  getAgentPortalCheckerProducts,
  purchaseAgentPortalCheckers,
} from "@/components/providers/apiProviders";

export type FulfilResult =
  /** PINs received and saved on the order. */
  | { outcome: "delivered" }
  /** AgentPortal definitely did not charge us (rejected, out of stock, not configured). Safe to refund. */
  | { outcome: "failed"; reason: string }
  /** We don't know if AgentPortal charged us (network error/timeout). Do NOT auto-refund; check manually. */
  | { outcome: "unknown"; reason: string };

/**
 * Sends a CheckerOrder to AgentPortal and records the outcome on the order.
 * The order's transaction_id is used as the purchase reference, so a retry
 * with the same order can't buy twice on AgentPortal's side.
 */
export async function fulfilCheckerOrder(order: HydratedDocument<ICheckerOrder>): Promise<FulfilResult> {
  const fail = async (reason: string, apiResponse?: unknown): Promise<FulfilResult> => {
    order.status = "failed";
    order.failureReason = reason;
    if (apiResponse !== undefined) order.apiResponse = apiResponse;
    await order.save();
    return { outcome: "failed", reason };
  };

  const apiKey = process.env.AGENT_PORTAL_API_KEY;
  if (!apiKey) return fail("Checker provider is not configured");

  order.status = "processing";
  await order.save();

  // 1. Find the AgentPortal product for this checker type (matched by code, e.g. "bece")
  let productId: string;
  try {
    const products = await getAgentPortalCheckerProducts(apiKey);
    if (!products.enabled) return fail("Checker sales are disabled on the provider");

    const product = products.data.find((p) => p.code.toLowerCase() === order.checkerType.toLowerCase());
    if (!product) return fail(`Provider has no ${order.checkerType} product`);
    if (!product.in_stock || product.stock_level === "out") return fail(`${order.checkerType} checkers are out of stock`);
    productId = product.id;
  } catch (err) {
    // Nothing has been bought yet, so any error here is a safe failure
    const reason = err instanceof Error ? err.message : "Could not reach checker provider";
    return fail(reason, err instanceof AgentPortalRejectedError ? err.body : undefined);
  }

  // 2. Buy the PINs
  try {
    const purchase = await purchaseAgentPortalCheckers(apiKey, {
      product_id: productId,
      quantity: order.quantity,
      reference: order.transaction_id,
    });

    if (!Array.isArray(purchase.pins) || purchase.pins.length === 0) {
      // Charged (2xx) but no PINs came back — needs a manual look, not a refund
      order.apiReference = purchase.purchase_id;
      order.apiResponse = purchase;
      order.failureReason = "Provider returned no PINs";
      await order.save();
      return { outcome: "unknown", reason: "Provider returned no PINs" };
    }

    const { pins, ...rest } = purchase;
    order.vouchers = pins.map((p) => ({ serial: String(p.serial), pin: String(p.pin) }));
    order.apiReference = purchase.purchase_id;
    order.apiResponse = rest; // PINs are kept only in `vouchers`
    order.status = "delivered";
    order.deliveredAt = new Date();
    order.failureReason = undefined;
    await order.save();
    return { outcome: "delivered" };
  } catch (err) {
    if (err instanceof AgentPortalRejectedError) {
      return fail(err.message, err.body);
    }
    // Network error / timeout: the purchase may or may not have gone through
    const reason = err instanceof Error ? err.message : "Provider did not respond";
    order.failureReason = `No response from provider: ${reason}`;
    await order.save();
    return { outcome: "unknown", reason };
  }
}
