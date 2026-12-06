import { Key } from "lucide-react";
import type { DefaultUser } from "next-auth";

declare module "next-auth" {
  interface Session {
    user?: {
      [key: string]: unknown;
    };
  }
}

declare module "next-auth/jwt/types" {
  interface JWT {
    [key: string]: unknown;
  }
}

declare interface APIResponseObject {
  message: string;
  success: boolean;
  [key: string]: unknown;
}
