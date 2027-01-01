import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const dynamic = "force-static";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  const logo = readFileSync(join(process.cwd(), "public", "brand", "logo.png"));
  const src = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          background: "#07080A",
          color: "#F5F6F8",
          padding: 64,
        }}
      >
        <img src={src} width={280} height={280} alt="" />
        <div style={{ display: "flex", flexDirection: "column", marginLeft: 36 }}>
          <div style={{ fontSize: 64 }}>ChurchFireTracker</div>
          <div style={{ fontSize: 28, color: "#B7BDC7", marginTop: 16 }}>
            A source-backed record of churches damaged or destroyed since 2000.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
