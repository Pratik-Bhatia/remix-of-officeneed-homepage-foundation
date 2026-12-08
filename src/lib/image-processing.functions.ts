import { createServerFn } from "@tanstack/react-start";
import { getRequestIP, getRequestHeader } from "@tanstack/react-start/server";
import { resolveCustomerIdFromToken } from "@/lib/b2b.functions";
import type { ProcessLogoResult } from "@/lib/logo-processing-core.server";

// Browser-facing module: only the server-function wrapper lives here. The
// real work (processLogoCore) is in logo-processing-core.server.ts and is
// loaded lazily inside the handler, so it never enters the client bundle.
export type { ProcessLogoResult };

export const processLogoServer = createServerFn({ method: "POST" })
  .inputValidator((data: { imageBase64: string; customerAccessToken: string }) => {
    if (!data || typeof data.imageBase64 !== "string") {
      throw new Error("Invalid request: image data is required.");
    }
    if (typeof data.customerAccessToken !== "string" || !data.customerAccessToken) {
      throw new Error("Please sign in to upload a logo.");
    }
    return data;
  })
  .handler(async ({ data }): Promise<ProcessLogoResult> => {
    // Paid provider call: only verified signed-in shoppers may trigger it.
    const customerId = await resolveCustomerIdFromToken(data.customerAccessToken);
    if (!customerId) {
      return { success: false, error: "Please sign in to upload a logo." };
    }
    const ip = getRequestIP() || getRequestHeader("x-forwarded-for") || "unknown";
    const { processLogoCore } = await import("@/lib/logo-processing-core.server");
    return processLogoCore({ imageBase64: data.imageBase64 }, ip);
  });
