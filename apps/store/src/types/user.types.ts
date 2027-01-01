export interface User {
  id: string;
  name: string;
  minecraftUsername?: string;
  edition?: "Java" | "Bedrock";
  giftThis?: boolean;
  giftRecipient?: string;
  giftRecipientEdition?: "Java" | "Bedrock";
}
