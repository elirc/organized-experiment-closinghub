import { NextRequest } from "next/server";
import { describe, expect, test } from "vitest";

import { POST } from "@/app/api/listings/route";

describe("POST /api/listings authorization", () => {
  test("rejects buyers trying to create a listing", async () => {
    // This matters because buyer-authenticated requests should never create operational inventory records.
    // A regression here would let the wrong persona mutate shared brokerage data from a legitimate session.
    const request = new NextRequest("http://localhost/api/listings", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-demo-user-id": "buyer-1"
      },
      body: JSON.stringify({
        streetAddress: "11 Mission St",
        city: "San Francisco",
        state: "CA",
        postalCode: "94105",
        listPrice: 950000,
        sellerName: "Test Seller",
        brokerId: "broker-1"
      })
    });

    const response = await POST(request, { params: undefined as never });

    expect(response.status).toBe(403);
  });
});
