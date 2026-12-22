import { ImageResponse } from "next/og";
import { MODELS } from "@/lib/pricing/models";

export const alt =
  "FrugAI — find out how much your LLM bill can shrink with sourced list prices";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#07261c",
          padding: "64px 72px",
          color: "#fffdf6",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center" }}>
            <div
              style={{
                width: 64,
                height: 64,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 16,
                backgroundColor: "#0c3b2c",
                color: "#d9f27a",
                fontSize: 34,
                fontWeight: 800,
                boxShadow: "5px 5px 0 #d9f27a",
                marginRight: 22,
              }}
            >
              F
            </div>
            <div style={{ fontSize: 38, fontWeight: 700 }}>FrugAI</div>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              borderRadius: 999,
              backgroundColor: "#d9f27a",
              color: "#07261c",
              padding: "12px 22px",
              fontSize: 21,
              fontWeight: 700,
            }}
          >
            Free · deterministic · no signup
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", maxWidth: 1030 }}>
          <div
            style={{
              fontSize: 86,
              fontWeight: 800,
              lineHeight: 1.04,
              letterSpacing: -2.5,
            }}
          >
            Your LLM bill has a floor.
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 86,
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: -2.5,
              color: "#d9f27a",
              marginTop: 6,
            }}
          >
            Find it.
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 27,
              lineHeight: 1.45,
              color: "#d3e0d7",
              marginTop: 26,
              maxWidth: 940,
            }}
          >
            Describe your workload. Get a sourced estimate across{" "}
            {MODELS.length} models with five cost levers counted once each.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            borderTop: "1px solid rgba(211, 224, 215, 0.25)",
            paddingTop: 24,
            fontSize: 21,
            color: "#d3e0d7",
          }}
        >
          <div style={{ display: "flex" }}>
            Official list prices · caching · batch · routing
          </div>
          <div style={{ display: "flex", color: "#d9f27a", fontWeight: 700 }}>
            frugai
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
