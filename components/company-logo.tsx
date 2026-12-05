"use client";
import React from "react";

interface CompanyLogoProps {
  company: string;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

export function CompanyLogo({ company, size = 18, className, style }: CompanyLogoProps) {
  const norm = (company || "").toLowerCase();

  const baseStyle: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    width: size,
    height: size,
    ...style,
  };

  // 1. Google (4-color official 'G')
  if (norm.includes("google")) {
    return (
      <span style={baseStyle} className={className} title="Google">
        <svg viewBox="0 0 24 24" width={size} height={size}>
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.15z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.26v3.15C3.25 21.36 7.34 24 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.26C.46 8.16 0 9.94 0 12s.46 3.84 1.26 5.42l4.02-3.15z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.25 2.64 1.26 6.58l4.02 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
          />
        </svg>
      </span>
    );
  }

  // 2. Amazon (Smile 'a' in Orange & Dark)
  if (norm.includes("amazon")) {
    return (
      <span style={baseStyle} className={className} title="Amazon">
        <svg viewBox="0 0 24 24" width={size} height={size}>
          <path
            fill="#FF9900"
            d="M13.88 17.65c-3.79 2.76-9.28 4.22-13.88 1.48-.2-.12-.04-.42.19-.34 4.88 1.57 10.39.38 13.99-1.52.48-.26.88.24.4 0.58z"
          />
          <path
            fill="#FF9900"
            d="M15.11 16.27c.43-.53 1.4-.24 2.1-.14.22.03.26.23.06.37-1.02.72-2.16 1.05-2.34.61-.06-.15.04-.57.18-.84z"
          />
          <path
            fill="#232F3E"
            d="M13.2 10.74c0-1.89-1.08-2.88-2.87-2.88-1.59 0-2.67.93-2.91 2.21l1.64.24c.14-.64.55-1.04 1.23-1.04.77 0 1.2.47 1.2 1.34v.45c-2.48.21-4.08.97-4.08 2.62 0 1.29.93 2.11 2.21 2.11 1.22 0 1.95-.55 2.37-1.35v1.17h1.65V10.74zm-1.71 3.01c-.24.57-.75.92-1.37.92-.61 0-1.01-.39-1.01-1.02 0-.82.68-1.25 2.38-1.42v1.52z"
          />
        </svg>
      </span>
    );
  }

  // 3. Microsoft (4-Square Color Blocks)
  if (norm.includes("microsoft")) {
    return (
      <span style={baseStyle} className={className} title="Microsoft">
        <svg viewBox="0 0 24 24" width={size} height={size}>
          <rect x="1" y="1" width="10.2" height="10.2" fill="#F25022" rx="1" />
          <rect x="12.8" y="1" width="10.2" height="10.2" fill="#7FBA00" rx="1" />
          <rect x="1" y="12.8" width="10.2" height="10.2" fill="#00A4EF" rx="1" />
          <rect x="12.8" y="12.8" width="10.2" height="10.2" fill="#FFB900" rx="1" />
        </svg>
      </span>
    );
  }

  // 4. Meta (Infinity Loop in Meta Blue)
  if (norm.includes("meta")) {
    return (
      <span style={baseStyle} className={className} title="Meta">
        <svg viewBox="0 0 24 24" width={size} height={size}>
          <path
            fill="#0668E1"
            d="M17.27 4C14.77 4 12.92 5.56 12 7.04 11.08 5.56 9.23 4 6.73 4 2.87 4 0 7.23 0 11.96c0 5.46 3.66 8.04 6.78 8.04 2.69 0 4.41-1.57 5.22-3.04.81 1.47 2.53 3.04 5.22 3.04 3.12 0 6.78-2.58 6.78-8.04C24 7.23 21.13 4 17.27 4zm-10.49 13.7c-2.34 0-4.48-1.92-4.48-5.74 0-3.41 1.86-5.65 4.48-5.65 2.19 0 3.73 1.57 4.54 3.79-.84 2.15-2.28 7.6-4.54 7.6zm10.49 0c-2.26 0-3.7-5.45-4.54-7.6.81-2.22 2.35-3.79 4.54-3.79 2.62 0 4.48 2.24 4.48 5.65 0 3.82-2.14 5.74-4.48 5.74z"
          />
        </svg>
      </span>
    );
  }

  // 5. Uber (Minimalist modern badge)
  if (norm.includes("uber")) {
    return (
      <span
        style={{
          ...baseStyle,
          background: "#000",
          borderRadius: 4,
          padding: 2,
        }}
        className={className}
        title="Uber"
      >
        <svg viewBox="0 0 24 24" width={size * 0.75} height={size * 0.75}>
          <circle cx="12" cy="12" r="10" stroke="#fff" strokeWidth="3" fill="none" />
          <rect x="7" y="10.5" width="10" height="3" fill="#fff" rx="1.5" />
        </svg>
      </span>
    );
  }

  // 6. Nexora Technologies (Hexagonal brand node)
  if (norm.includes("nexora")) {
    return (
      <span style={baseStyle} className={className} title="Nexora Technologies">
        <svg viewBox="0 0 24 24" width={size} height={size}>
          <polygon points="12,2 22,8 22,18 12,22 2,18 2,8" fill="none" stroke="#80c946" strokeWidth="2.5" />
          <circle cx="12" cy="12" r="3.5" fill="#80c946" />
        </svg>
      </span>
    );
  }

  // 7. Razorpay (Lightning 'R' Blade)
  if (norm.includes("razorpay")) {
    return (
      <span style={baseStyle} className={className} title="Razorpay">
        <svg viewBox="0 0 24 24" width={size} height={size}>
          <path
            fill="#3395FF"
            d="M18.8 2.5L7.4 12.3h5.6l-5.8 9.2 12.6-11.4h-5.6l4.6-7.6z"
          />
        </svg>
      </span>
    );
  }

  // 8. TCS / Infosys / Enterprise Tech
  if (norm.includes("tcs") || norm.includes("infosys") || norm.includes("tata")) {
    return (
      <span
        style={{
          ...baseStyle,
          background: "linear-gradient(135deg, #0076CE, #002B49)",
          borderRadius: 4,
          color: "#fff",
          fontSize: 9,
          fontWeight: 900,
          fontFamily: "system-ui, sans-serif",
          lineHeight: 1,
        }}
        className={className}
        title="TCS / Infosys"
      >
        TCS
      </span>
    );
  }

  // Default corporate glyph
  return (
    <span
      style={{
        ...baseStyle,
        background: "var(--panel-bg, #f4f4f5)",
        border: "1px solid var(--border-color, #e5e7eb)",
        borderRadius: 4,
        color: "#71717a",
        fontSize: 10,
        fontWeight: 700,
      }}
      className={className}
      title={company}
    >
      🏢
    </span>
  );
}
