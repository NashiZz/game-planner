import { cn } from "@/lib/utils";

export function GameIcon({
  name,
  color,
  src,
  size = 24,
  className,
}: {
  name: string;
  color: string;
  src?: string | null;
  size?: number;
  className?: string;
}) {
  const box = { width: size, height: size };

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        style={box}
        className={cn("shrink-0 rounded-md object-cover", className)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{ ...box, backgroundColor: color, fontSize: size * 0.5 }}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-md font-semibold text-white",
        className
      )}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}