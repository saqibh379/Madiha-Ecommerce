import { useState } from "react";
import { ImageOff } from "lucide-react";
import { safeProductImageUrlLenient } from "../../utils/mediaUrl";

export default function ProductImage({
  src,
  alt = "",
  fit = "cover",
  className = "",
  imgClassName = "",
  loading = "lazy",
  fetchPriority,
}) {
  const safeSrc = safeProductImageUrlLenient(src);
  const [failedSrc, setFailedSrc] = useState("");
  const failed = Boolean(safeSrc) && failedSrc === safeSrc;

  return (
    <div className={`relative overflow-hidden bg-sand ${className}`}>
      {!safeSrc || failed ? (
        <div className="grid h-full w-full place-items-center text-muted">
          <ImageOff size={28} strokeWidth={1.5} />
        </div>
      ) : (
        <img
          src={safeSrc}
          alt={alt}
          loading={loading}
          fetchPriority={fetchPriority}
          decoding="async"
          onError={() => setFailedSrc(safeSrc)}
          className={`block h-full w-full object-center ${fit === "contain" ? "object-contain p-2" : "object-cover"} ${imgClassName}`}
        />
      )}
    </div>
  );
}
