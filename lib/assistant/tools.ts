import mongoose from "mongoose";
import dbConnect from "@/lib/mongoose";
import User from "@/models/User";
import Order from "@/models/Order";
import CheckerOrder from "@/models/CheckerOrder";
import Transaction from "@/models/Transaction";
import AgentStore from "@/models/AgentStore";
import Bundle from "@/models/Bundle";
import Setting from "@/models/Setting";
import type { OrderCard } from "@/lib/assistant/orderCard";

/**
 * Read-only functions the assistant can call.
 *
 * Safety rules:
 * - The account is ALWAYS the one from the server session, never an ID from
 *   the chat, so nobody can read someone else's data by asking.
 * - Nothing here spends money or changes data.
 * - Checker PINs are never returned. Phone numbers are partly hidden.
 */

export type Viewer = { id?: string; name?: string | null; role?: string | null } | null;

type ToolDef = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

const SITE_URL = "https://www.nexabundles.com";

function cedis(n: number | undefined) {
  return `GH₵${Number(n ?? 0).toFixed(2)}`;
}

function maskPhone(phone?: string) {
  const p = (phone ?? "").replace(/\s+/g, "");
  return p.length >= 7 ? `${p.slice(0, 3)}****${p.slice(-3)}` : "—";
}

/** Compares Ghana numbers written as 024…, 23324… or +23324… */
function samePhone(a?: string, b?: string) {
  const last9 = (s?: string) => (s ?? "").replace(/\D/g, "").slice(-9);
  const x = last9(a);
  return x.length === 9 && x === last9(b);
}

function date(d?: Date) {
  return d
    ? new Date(d).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Africa/Accra",
      })
    : "—";
}

function statusText(status?: string) {
  switch (status) {
    case "delivered":
      return "delivered";
    case "failed":
      return "failed";
    case "refunded":
      return "refunded";
    case "reversed":
      return "reversed (money returned)";
    case "pending -awaiting validation":
      return "pending, awaiting validation";
    default:
      return "processing (still being delivered)";
  }
}

type LeanOrder = {
  transaction_id: string;
  payment_id?: string;
  bundleName: string;
  network: string;
  price: number;
  phoneNumber: string;
  status: string;
  createdAt: Date;
};

type LeanCheckerOrder = {
  transaction_id: string;
  checkerName: string;
  checkerType: string;
  quantity: number;
  price: number;
  phoneNumber: string;
  status: string;
  failureReason?: string;
  createdAt: Date;
};

const orderFields = "transaction_id payment_id bundleName network price phoneNumber status createdAt";
const checkerFields = "transaction_id checkerName checkerType quantity price phoneNumber status failureReason createdAt";

function isAfaOrder(o: { bundleName: string; network: string }) {
  return /afa/i.test(o.bundleName) || /afa/i.test(o.network);
}

/** Data bundles are saved as a bare size like "5", meaning 5GB. */
function orderItem(o: { bundleName: string; network: string }) {
  if (isAfaOrder(o)) return o.bundleName;
  const name = o.bundleName.trim();
  return `${o.network} ${/^\d+(\.\d+)?$/.test(name) ? `${name}GB` : name}`;
}

function describeOrder(o: LeanOrder) {
  const isAfa = isAfaOrder(o);
  return {
    kind: isAfa ? "AFA registration" : "data bundle",
    reference: o.transaction_id,
    item: orderItem(o),
    sentTo: maskPhone(o.phoneNumber),
    amount: cedis(o.price),
    status: statusText(o.status),
    date: date(o.createdAt),
  };
}

function describeChecker(c: LeanCheckerOrder) {
  return {
    kind: "results checker",
    reference: c.transaction_id,
    item: `${c.quantity} × ${c.checkerName}`,
    phone: maskPhone(c.phoneNumber),
    amount: cedis(c.price),
    status: statusText(c.status),
    ...(c.status === "failed" && c.failureReason ? { note: "Delivery failed; contact WhatsApp support." } : {}),
    date: date(c.createdAt),
    pins: "Not shown in chat for security.",
  };
}

// ---------- Tool definitions ----------

const TRACK_BY_PHONE: ToolDef = {
  type: "function",
  function: {
    name: "track_orders_by_phone",
    description:
      "Track the latest data bundle and AFA orders sent to a phone number. Works for anyone, signed in or not. Returns only the bundle, status and date of the last 3 orders (no amounts or references). Ask for the phone number if the customer hasn't given one.",
    parameters: {
      type: "object",
      properties: {
        phone: { type: "string", description: "The Ghana phone number the data was sent to, e.g. 0241234567." },
      },
      required: ["phone"],
      additionalProperties: false,
    },
  },
};

const CHECK_ORDER: ToolDef = {
  type: "function",
  function: {
    name: "check_order_status",
    description:
      "Signed-in customers only: full details of one of their own orders (data bundle, AFA or results checker) by its order or payment reference, including the amount paid.",
    parameters: {
      type: "object",
      properties: {
        reference: { type: "string", description: "The order or Paystack payment reference." },
        phone: {
          type: "string",
          description: "Optional: phone number used on the order.",
        },
      },
      required: ["reference"],
      additionalProperties: false,
    },
  },
};

const ACCOUNT_TOOLS: ToolDef[] = [
  {
    type: "function",
    function: {
      name: "get_wallet_balance",
      description: "Get the signed-in customer's current wallet balance and account type.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "get_recent_orders",
      description:
        "List the signed-in customer's most recent orders (data bundles, AFA and results checkers), newest first. Use for questions like 'where is my data' or 'did my last order go through'.",
      parameters: {
        type: "object",
        properties: {
          limit: { type: "integer", minimum: 1, maximum: 10, description: "How many orders, default 5." },
          phone: {
            type: "string",
            description: "Only orders sent to this phone number, if the customer mentions one.",
          },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_recent_transactions",
      description:
        "List the signed-in customer's recent wallet transactions (top-ups, purchases, deductions), newest first.",
      parameters: {
        type: "object",
        properties: {
          limit: { type: "integer", minimum: 1, maximum: 10, description: "How many, default 5." },
        },
        additionalProperties: false,
      },
    },
  },
];

const AGENT_TOOL: ToolDef = {
  type: "function",
  function: {
    name: "get_store_summary",
    description:
      "For agents: their store name and link, total sales count and current profit balance available to withdraw.",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
};

const PREPARE_ORDER: ToolDef = {
  type: "function",
  function: {
    name: "prepare_data_order",
    description:
      "Prepare a data bundle order when the customer clearly wants to buy one. This does NOT buy anything: it shows the customer an order card with a Confirm button, and the purchase only happens if they tap it. Call it once you know the network, the bundle size and the phone number to receive the data; ask for whatever is missing first.",
    parameters: {
      type: "object",
      properties: {
        network: { type: "string", enum: ["MTN", "Telecel", "AirtelTigo"] },
        bundle: { type: "string", description: "Bundle size as listed, e.g. '5GB' or '500MB'." },
        phone: { type: "string", description: "The 10-digit Ghana number to receive the data." },
      },
      required: ["network", "bundle", "phone"],
      additionalProperties: false,
    },
  },
};

export function toolsFor(viewer: Viewer): ToolDef[] {
  if (!viewer?.id) return [TRACK_BY_PHONE, PREPARE_ORDER];
  const tools = [TRACK_BY_PHONE, PREPARE_ORDER, CHECK_ORDER, ...ACCOUNT_TOOLS];
  if (viewer.role === "agent" || viewer.role === "admin") tools.push(AGENT_TOOL);
  return tools;
}

// ---------- Tool implementations ----------

function clampLimit(v: unknown) {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(Math.max(n, 1), 10) : 5;
}

/** The ways a Ghana number is commonly saved: 0241234567, 233241234567, +233241234567. */
function phoneVariants(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const local = digits.startsWith("233") ? digits.slice(3) : digits.replace(/^0/, "");
  if (!/^\d{9}$/.test(local)) return null;
  return [`0${local}`, `233${local}`, `+233${local}`, local];
}

async function trackOrdersByPhone(args: Record<string, unknown>) {
  const variants = phoneVariants(String(args.phone ?? ""));
  if (!variants) {
    return { error: "That doesn't look like a Ghana phone number. Ask for the 10-digit number, e.g. 0241234567." };
  }
  const orders = await Order.find({ phoneNumber: { $in: variants } })
    .sort({ createdAt: -1 })
    .limit(3)
    .select("bundleName network status createdAt")
    .lean<{ bundleName: string; network: string; status: string; createdAt: Date }[]>();

  if (orders.length === 0) {
    return {
      orders: [],
      message:
        "No orders found for that number. Ask the customer to check the number. If they paid and nothing shows, they should contact WhatsApp support with their Paystack receipt.",
    };
  }
  return {
    phone: maskPhone(variants[0]),
    orders: orders.map((o) => ({ item: orderItem(o), status: statusText(o.status), date: date(o.createdAt) })),
    note: "Only the last 3 orders are shown. Signed-in customers can see all their orders at /dashboard/orders.",
  };
}

async function checkOrderStatus(viewer: Viewer, args: Record<string, unknown>) {
  const reference = String(args.reference ?? "").trim().slice(0, 100);
  const phone = typeof args.phone === "string" ? args.phone : undefined;
  if (reference.length < 4) return { error: "Please ask the customer for their full order reference." };

  const signedIn = Boolean(viewer?.id);
  if (!signedIn && !phone) {
    return { error: "Ask the visitor for the phone number used on this order, then try again." };
  }

  // Guests' data orders are saved with a "paid_" prefix on the internal reference.
  const refs = [reference, `paid_${reference}`];
  const [order, checker] = await Promise.all([
    Order.findOne({ $or: [{ transaction_id: { $in: refs } }, { payment_id: reference }] })
      .select(`${orderFields} user`)
      .lean<LeanOrder & { user?: mongoose.Types.ObjectId }>(),
    CheckerOrder.findOne({ $or: [{ transaction_id: { $in: refs } }, { payment_id: reference }] })
      .select(`${checkerFields} user`)
      .lean<LeanCheckerOrder & { user?: mongoose.Types.ObjectId }>(),
  ]);

  const found = order ?? checker;
  // Signed-in: the order must belong to them, or match the phone they give.
  // Guests: the phone number must match. Same "not found" answer either way,
  // so references can't be probed.
  const allowed =
    found &&
    ((signedIn && found.user && String(found.user) === viewer!.id) || (phone && samePhone(phone, found.phoneNumber)));

  if (!found || !allowed) {
    return {
      found: false,
      message:
        "No matching order was found for that reference and phone number. Ask the customer to check both, or contact WhatsApp support.",
    };
  }
  return { found: true, order: order ? describeOrder(order) : describeChecker(checker!) };
}

async function getWalletBalance(viewer: Viewer) {
  const user = await User.findById(viewer!.id).select("walletBalance role").lean<{ walletBalance: number; role: string }>();
  if (!user) return { error: "Account not found." };
  return { balance: cedis(user.walletBalance), accountType: user.role, topUpPage: "/dashboard/wallet" };
}

async function getRecentOrders(viewer: Viewer, args: Record<string, unknown>) {
  const limit = clampLimit(args.limit);
  const userId = new mongoose.Types.ObjectId(viewer!.id);
  const phone = typeof args.phone === "string" ? args.phone : undefined;
  // Fetch a few extra when filtering by phone, since that filter runs here.
  const take = phone ? 30 : limit;

  const [orders, checkers] = await Promise.all([
    Order.find({ user: userId }).sort({ createdAt: -1 }).limit(take).select(orderFields).lean<LeanOrder[]>(),
    CheckerOrder.find({ user: userId }).sort({ createdAt: -1 }).limit(take).select(checkerFields).lean<LeanCheckerOrder[]>(),
  ]);

  const merged = [
    ...orders.map((o) => ({ at: new Date(o.createdAt).getTime(), phone: o.phoneNumber, row: describeOrder(o) })),
    ...checkers.map((c) => ({ at: new Date(c.createdAt).getTime(), phone: c.phoneNumber, row: describeChecker(c) })),
  ]
    .filter((x) => !phone || samePhone(phone, x.phone))
    .sort((a, b) => b.at - a.at)
    .slice(0, limit)
    .map((x) => x.row);

  return merged.length
    ? { orders: merged, allOrdersPage: "/dashboard/orders" }
    : { orders: [], message: phone ? "No orders to that number." : "This customer has no orders yet." };
}

async function getRecentTransactions(viewer: Viewer, args: Record<string, unknown>) {
  const limit = clampLimit(args.limit);
  const rows = await Transaction.find({ user: new mongoose.Types.ObjectId(viewer!.id) })
    .sort({ createdAt: -1 })
    .limit(limit)
    .select("transactionType type amount description status createdAt")
    .lean<{ transactionType: string; type: string; amount: number; description: string; status: string; createdAt: Date }[]>();

  return {
    transactions: rows.map((t) => ({
      direction: t.transactionType === "credit" ? "money in" : "money out",
      type: t.type,
      amount: cedis(t.amount),
      description: t.description,
      status: t.status,
      date: date(t.createdAt),
    })),
    historyPage: "/dashboard/transactions",
  };
}

async function getStoreSummary(viewer: Viewer) {
  const store = await AgentStore.findOne({ user: new mongoose.Types.ObjectId(viewer!.id) })
    .select("storeName slug isActive totalSalesCount totalProfit")
    .lean<{ storeName: string; slug: string; isActive: boolean; totalSalesCount: number; totalProfit: number }>();
  if (!store) {
    return { hasStore: false, message: "No store set up yet. The agent can create it at /dashboard/store." };
  }
  return {
    hasStore: true,
    storeName: store.storeName,
    storeLink: `${SITE_URL}/store/${store.slug}`,
    active: store.isActive,
    totalSales: store.totalSalesCount,
    profitBalance: cedis(store.totalProfit),
    withdraw: "Minimum GH₵50.00 at /dashboard/withdraw",
  };
}

const NETWORK_ALIASES: Record<string, OrderCard["network"]> = {
  mtn: "MTN",
  telecel: "Telecel",
  vodafone: "Telecel",
  airteltigo: "AirtelTigo",
  airtel: "AirtelTigo",
  tigo: "AirtelTigo",
  at: "AirtelTigo",
};

/** "5GB", "5 gb", "5" → "5gb"; "500MB" → "500mb". Used to match what customers type. */
function sizeKey(name: string) {
  const s = name.toLowerCase().replace(/\s+/g, "").replace(/non-?expiry/g, "");
  return /^\d+(\.\d+)?$/.test(s) ? `${s}gb` : s;
}

async function prepareDataOrder(viewer: Viewer, args: Record<string, unknown>) {
  const network = NETWORK_ALIASES[String(args.network ?? "").toLowerCase().replace(/[\s-]/g, "")];
  if (!network) return { error: "Ask which network: MTN, Telecel or AirtelTigo." };

  const variants = phoneVariants(String(args.phone ?? ""));
  if (!variants) return { error: "Ask for the 10-digit Ghana number to receive the data, e.g. 0241234567." };
  const phone = variants[0];

  const closed = await Setting.findOne({ key: "ordersClosed" }).select("value").lean<{ value: unknown }>();
  if (Boolean(closed?.value)) {
    return { error: "Orders are closed right now. Tell the customer to check back later." };
  }

  // Same price list the checkout uses: agents get agent prices, everyone else user prices.
  let role: string | undefined;
  let walletBalance: number | undefined;
  if (viewer?.id) {
    const user = await User.findById(viewer.id).select("role walletBalance").lean<{ role: string; walletBalance: number }>();
    if (!user) return { error: "Account not found." };
    role = user.role;
    walletBalance = user.walletBalance;
  }
  const audience = role === "agent" ? "agent" : "user";

  const bundles = await Bundle.find({ network, audience, isActive: true })
    .select("name price sizeValue")
    .sort({ sizeValue: 1, price: 1 })
    .lean<{ _id: mongoose.Types.ObjectId; name: string; price: number }[]>();
  const wanted = sizeKey(String(args.bundle ?? ""));
  const bundle = bundles.find((b) => sizeKey(b.name) === wanted);
  if (!bundle) {
    return {
      error: `There's no ${network} ${args.bundle} bundle. Offer one of these instead.`,
      available: bundles.map((b) => `${sizeKey(b.name).toUpperCase()} ${cedis(b.price)}`),
    };
  }

  const payment: OrderCard["payment"] = viewer?.id ? "wallet" : "paystack";
  // Paystack checkout adds 2%, the same as /buy.
  const total = payment === "paystack" ? Math.round(bundle.price * 1.02 * 100) / 100 : bundle.price;
  const label = `${network} ${sizeKey(bundle.name).toUpperCase()}`;

  const card: OrderCard = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    network,
    bundleId: String(bundle._id),
    bundleName: bundle.name,
    label,
    price: bundle.price,
    phone,
    payment,
    total,
  };

  const lowBalance = payment === "wallet" && (walletBalance ?? 0) < bundle.price;
  return {
    result: {
      prepared: true,
      order: `${label} to ${phone}`,
      price: cedis(bundle.price),
      ...(payment === "paystack"
        ? { payWith: "Paystack (MoMo or card)", totalWithFee: cedis(total) }
        : { payWith: "wallet", walletBalance: cedis(walletBalance) }),
      ...(lowBalance ? { warning: "Wallet balance is too low. They must top up at /dashboard/wallet before confirming." } : {}),
      next: "An order card with a Confirm button is now showing. Tell the customer to check the details and tap Confirm. Do not say the order is placed.",
    },
    card,
  };
}

/**
 * Runs one tool call. `content` is the JSON the model sees; `card` is an
 * order card to show in the chat (the model never sees or edits it).
 */
export async function runTool(
  viewer: Viewer,
  name: string,
  rawArgs: string,
): Promise<{ content: string; card?: OrderCard }> {
  const reply = (v: unknown) => ({ content: JSON.stringify(v) });
  let args: Record<string, unknown> = {};
  try {
    const parsed = rawArgs ? JSON.parse(rawArgs) : {};
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) args = parsed;
  } catch {
    return reply({ error: "Invalid tool arguments." });
  }

  // Only tools offered to this viewer may run.
  if (!toolsFor(viewer).some((t) => t.function.name === name)) {
    return reply({ error: "That lookup isn't available. The customer may need to sign in." });
  }
  if (viewer?.id && !mongoose.Types.ObjectId.isValid(viewer.id)) {
    return reply({ error: "Account not found." });
  }

  try {
    await dbConnect();
    let result: unknown;
    switch (name) {
      case "prepare_data_order": {
        const prepared = await prepareDataOrder(viewer, args);
        if ("card" in prepared && prepared.card) {
          return { content: JSON.stringify(prepared.result), card: prepared.card };
        }
        result = prepared;
        break;
      }
      case "track_orders_by_phone":
        result = await trackOrdersByPhone(args);
        break;
      case "check_order_status":
        result = await checkOrderStatus(viewer, args);
        break;
      case "get_wallet_balance":
        result = await getWalletBalance(viewer);
        break;
      case "get_recent_orders":
        result = await getRecentOrders(viewer, args);
        break;
      case "get_recent_transactions":
        result = await getRecentTransactions(viewer, args);
        break;
      case "get_store_summary":
        result = await getStoreSummary(viewer);
        break;
      default:
        result = { error: "Unknown tool." };
    }
    return reply(result);
  } catch (err) {
    console.error(`Assistant tool ${name} failed`, err);
    return reply({ error: "The lookup failed. Ask the customer to try again or use WhatsApp support." });
  }
}
