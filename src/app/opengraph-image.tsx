import { ImageResponse } from "next/og";

export const alt = "Student OS — your calm academic workspace";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          position: "relative",
          overflow: "hidden",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #0c0e15 0%, #19172a 58%, #172331 100%)",
          color: "#f1f1f7",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div
          style={{
            position: "absolute",
            right: -85,
            top: -165,
            width: 590,
            height: 590,
            borderRadius: "50%",
            border: "1px solid rgba(167,139,250,0.2)",
          }}
        />
        <div
          style={{
            position: "absolute",
            right: 16,
            top: -64,
            width: 390,
            height: 390,
            borderRadius: "50%",
            border: "1px solid rgba(135,184,255,0.16)",
          }}
        />
        <div style={{ display: "flex", alignItems: "center", position: "relative" }}>
          <div
            style={{
              width: 54,
              height: 54,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 17,
              background: "linear-gradient(145deg, #8770ef, #5443ad)",
              color: "#ffffff",
              fontSize: 32,
              fontWeight: 700,
            }}
          >
            S
          </div>
          <div style={{ display: "flex", flexDirection: "column", marginLeft: 16 }}>
            <span style={{ fontSize: 22, fontWeight: 700, letterSpacing: 1.5 }}>STUDENT OS</span>
            <span style={{ marginTop: 4, color: "#aaa4bf", fontSize: 13, letterSpacing: 2.2 }}>
              YOUR ACADEMIC HOME
            </span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", position: "relative", maxWidth: 850 }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 66, lineHeight: 1.08, fontWeight: 700, letterSpacing: -2.2 }}>
            <span>A little progress</span>
            <span>goes a long way.</span>
          </div>
          <div style={{ marginTop: 22, color: "#c5c2d2", fontSize: 24, lineHeight: 1.4 }}>
            Plan your study. Find your focus. Learn with AI.
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            position: "relative",
            color: "#bcaeff",
            fontSize: 16,
            letterSpacing: 1.4,
          }}
        >
          <span>PLAN</span>
          <span style={{ margin: "0 16px", color: "#6d6489" }}>·</span>
          <span>FOCUS</span>
          <span style={{ margin: "0 16px", color: "#6d6489" }}>·</span>
          <span>LEARN</span>
          <span style={{ marginLeft: "auto", color: "#89869a", fontSize: 15, letterSpacing: 0 }}>
            sakaluosstudent.vercel.app
          </span>
        </div>
      </div>
    ),
    size,
  );
}
