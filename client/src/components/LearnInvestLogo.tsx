interface LogoProps {
  size?: number;
  height?: number;
  className?: string;
  variant?: "icon" | "full";
}

export function LearnInvestLogo({
  size,
  height,
  className = "",
  variant = "full",
}: LogoProps) {
  if (variant === "icon") {
    const h = size ?? height ?? 48;
    return (
      <img
        src="/multibank-group-logo.png"
        alt="MultiBank Group"
        height={h}
        className={className}
        style={{ width: "auto" }}
      />
    );
  }

  const h = size ?? height ?? 32;
  const aspectRatio = 2170 / 725;
  const w = Math.round(h * aspectRatio);

  return (
    <img
      src="/multibank-group-logo.png"
      alt="MultiBank Group"
      width={w}
      height={h}
      className={className}
    />
  );
}
