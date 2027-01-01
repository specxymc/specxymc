export interface TestPayment {
  orderId: string;
  amount: number;
  status: "created" | "success" | "failed";
}
