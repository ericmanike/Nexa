export async function handleDataBundlesHub(order: any, data: any, apiKey: string) {


  const res = await fetch(
    "https://www.databundleshub.com/api/developer/purchase",
   
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({
      "phoneNumber": data.phoneNumber.trim(),
      "capacity":`${parseInt(data.bundleName)}`
      }),
    }
  );

  const result = await res.json();

  if (result.success && result.data) {
    order.transaction_id = "nexa-" + result.data.purchaseId;
    order.status = "processing";
    await order.save();
  }
  //  console.log('Databundlehub result:', result);
  return result;

}







export async  function  handleTopily(order: any, data: any, apiKey: string){

  let networkId;

  if (data.network === "MTN") networkId = 3;
  else if (data.network === "TELECEL") networkId = 2;
  else if (data.network.startsWith("AT")) networkId = 4;
  else throw new Error("Invalid network");

  const res = await fetch(
    "https://toppily.com/api/v1/buy-data-package",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({
        recipient_msisdn: data.phoneNumber.trim(),
        network_id: networkId,
        shared_bundle: (parseInt(data.bundleName) *1000),
        incoming_api_ref: data.reference, 
      }),
    }
  );
  const result = await res.json();

  if (result.transaction_code) {
    order.transaction_id = "nexa-"+ result.transaction_code;
    order.status = "processing";
    await order.save();
  }
 //   console.log('Dakazina result:', result);
  return result;


  
    
}

export async function handleAgentPortal(order: any, data: any, apiKey: string) {
  let networkKey;

  if (data.network.toUpperCase() === "MTN") networkKey = "MTN";
  else if (data.network.toUpperCase() === "TELECEL") networkKey = "Telecel";
  else if (data.network.toUpperCase().startsWith("A")) networkKey = "AirtelTigo";
  else throw new Error("Invalid network");

  const res = await fetch("https://api.agentportalgh.com/api/queue/add", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      "service": networkKey, 
      "items": [
        { "msisdn": data.phoneNumber.trim(), "data_gb": parseInt(data.bundleName), "reference": data.reference }
      ]
    }),
  });

  const result = await res.json();

  //console.log('AgentPortal result:', result);

if(result.charged){
  order.transaction_id = 'nexa-'+ result.batch_id;
  order.status = "processing"; 
  await order.save();
}
 // console.log('AgentPortal result:', result);
  return result;
}

// ---------------------------------------------------------------------------
// AgentPortal — Results checkers (WASSCE / BECE)
// ---------------------------------------------------------------------------

const AGENT_PORTAL_BASE_URL = "https://api.agentportalgh.com";

export interface AgentPortalCheckerProduct {
  id: string;
  code: string;                         // e.g. "bece", "wassce"
  name: string;
  price: number;                        // Our unit cost
  in_stock: boolean;
  stock_level: "ok" | "low" | "out";
}

export interface AgentPortalCheckerPurchase {
  purchase_id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  total: number;
  charged: number;
  balance: number;
  pins: { serial: string; pin: string }[];
}

/** Error thrown when AgentPortal answers with a non-2xx status (a definite "no"). */
export class AgentPortalRejectedError extends Error {
  constructor(message: string, public status: number, public body: unknown) {
    super(message);
    this.name = "AgentPortalRejectedError";
  }
}

async function agentPortalCheckerRequest<T>(path: string, apiKey: string, body?: unknown): Promise<T> {
  const res = await fetch(`${AGENT_PORTAL_BASE_URL}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "x-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message = data?.message || data?.error || data?.detail || `AgentPortal request failed (${res.status})`;
    throw new AgentPortalRejectedError(String(message), res.status, data);
  }
  return data as T;
}

/** GET /api/checkers/products */
export function getAgentPortalCheckerProducts(apiKey: string) {
  return agentPortalCheckerRequest<{ enabled: boolean; data: AgentPortalCheckerProduct[] }>(
    "/api/checkers/products",
    apiKey
  );
}

/** POST /api/checkers/purchase — charges our AgentPortal balance and returns the PINs. */
export function purchaseAgentPortalCheckers(
  apiKey: string,
  params: { product_id: string; quantity: number; reference: string }
) {
  return agentPortalCheckerRequest<AgentPortalCheckerPurchase>("/api/checkers/purchase", apiKey, params);
}
