/** Shared layout for link-preview images. Satori supports inline styles only. */
export default function OgCard({
  title,
  detail,
  floor,
}: {
  title: string;
  detail: string;
  /** Optimized bill as a share of today's bill, 0..1. */
  floor: number;
}) {
  const kept = Math.min(100, Math.max(1, floor * 100));
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: "#ffffff",
        color: "#1b1b1f",
        padding: "64px 72px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center" }}>
        <div
          style={{
            width: 52,
            height: 52,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            borderRadius: 13,
            backgroundColor: "#1b1b1f",
            padding: "0 12px",
            marginRight: 18,
          }}
        >
          <div style={{ width: 28, height: 8, borderRadius: 2, backgroundColor: "#ffffff" }} />
          <div style={{ width: 11, height: 8, borderRadius: 2, backgroundColor: "#8ab4f8", marginTop: 6 }} />
        </div>
        <div style={{ fontSize: 34 }}>FrugAI</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 72, lineHeight: 1.1, letterSpacing: -2.5 }}>
          {title}
        </div>
        <div style={{ fontSize: 32, lineHeight: 1.4, color: "#5d5d67", marginTop: 20 }}>
          {detail}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", width: "100%" }}>
        <div style={{ width: "100%", height: 30, borderRadius: 5, backgroundColor: "#1b1b1f" }} />
        <div style={{ display: "flex", width: "100%", marginTop: 12 }}>
          <div style={{ width: `${kept}%`, height: 30, borderRadius: 5, backgroundColor: "#1a62d6" }} />
        </div>
      </div>
    </div>
  );
}
