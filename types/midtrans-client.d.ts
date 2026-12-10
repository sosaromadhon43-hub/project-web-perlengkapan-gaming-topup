declare module "midtrans-client" {
  export interface MidtransOptions {
    isProduction?: boolean;
    serverKey: string;
    clientKey?: string;
  }

  export interface SnapTransactionResponse {
    token: string;
    redirect_url: string;
  }

  export interface TransactionStatus {
    transaction_id?: string;
    order_id?: string;
    status_code?: string;
    transaction_status?: string;
    fraud_status?: string;
    payment_type?: string;
    gross_amount?: string;
    transaction_time?: string;
    expiry_time?: string;
    va_numbers?: Array<{ bank: string; va_number: string }>;
    permata_va_number?: string;
    bill_key?: string;
    biller_code?: string;
  }

  export interface TransactionApi {
    status(id: string): Promise<TransactionStatus>;
    statusb2b(id: string): Promise<TransactionStatus[]>;
    approve(id: string): Promise<TransactionStatus>;
    deny(id: string): Promise<TransactionStatus>;
    cancel(id: string): Promise<TransactionStatus>;
    expire(id: string): Promise<TransactionStatus>;
    refund(id: string, parameter?: Record<string, unknown>): Promise<TransactionStatus>;
  }

  export class Snap {
    constructor(options: MidtransOptions);
    createTransaction(parameter: Record<string, unknown>): Promise<SnapTransactionResponse>;
  }

  export class CoreApi {
    constructor(options: MidtransOptions);
    transaction: TransactionApi;
  }

  const midtransClient: {
    Snap: typeof Snap;
    CoreApi: typeof CoreApi;
  };

  export default midtransClient;
}
