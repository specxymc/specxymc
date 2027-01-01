export type ProductCategory = "Ranks" | "Crates" | "Keys" | "Cosmetics" | "Bundles" | "Special Offers";

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  description: string;
  features: string[];
  includes?: string[];
  image?: string;
  badge?: string;
  purchase_limit?: string;
}
