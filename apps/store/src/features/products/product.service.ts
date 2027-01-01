import type { Product } from "../../types/product.types";
import { getDatabaseServerUrl } from "../../utils/constants";

async function readItems(): Promise<Product[]> {
  const response = await fetch(`${getDatabaseServerUrl()}/api/items`, { cache: "no-store" });
  if (!response.ok) throw new Error(`Item request failed (${response.status})`);
  return response.json();
}

export async function fetchProducts(): Promise<Product[]> {
  return readItems();
}

export async function fetchProduct(id: string): Promise<Product> {
  const products = await readItems();
  const product = products.find((item) => item.id === id);
  if (!product) throw new Error("Item request failed (404)");
  return product;
}
