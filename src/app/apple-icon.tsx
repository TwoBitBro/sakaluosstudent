import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";
export const dynamic = "force-static";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 42,
          background: "linear-gradient(145deg, #8770ef, #5140a4)",
          color: "#ffffff",
          fontSize: 112,
          fontWeight: 700,
          fontFamily: "Arial, sans-serif",
        }}
      >
        S
      </div>
    ),
    size,
  );
}
