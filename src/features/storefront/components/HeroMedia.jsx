import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import ProductImage from "../../../components/common/ProductImage";
import { safeMediaUrl, youtubeEmbedUrl, youtubeVideoId } from "../../../utils/mediaUrl";

function allowed(value) {
  try {
    return safeMediaUrl(value);
  } catch {
    return "";
  }
}

export default function HeroMedia({ mediaType = "image", mediaUrl = "", posterUrl = "", title = "", active = true, showMute = false }) {
  const src = allowed(mediaUrl);
  const poster = allowed(posterUrl);
  const youtubeId = mediaType === "video" ? youtubeVideoId(src) : "";
  const [muted, setMuted] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setMuted(true);
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <ProductImage
        src={poster}
        alt={title}
        loading={active ? "eager" : "lazy"}
        fetchPriority={active ? "high" : undefined}
        className="h-full w-full"
      />
    );
  }

  if (mediaType === "video" && youtubeId) {
    if (!active) {
      return (
        <ProductImage
          src={poster}
          alt=""
          loading="lazy"
          className="h-full w-full"
        />
      );
    }
    return (
      <>
        <iframe
          key={`${youtubeId}-${muted}`}
          title={title || "Hero film"}
          src={youtubeEmbedUrl(youtubeId, { muted })}
          className="pointer-events-none h-full w-full border-0"
          allow="autoplay; encrypted-media; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
        />
        {showMute ? (
          <button
            type="button"
            onClick={() => setMuted((value) => !value)}
            className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full bg-foam/90 text-ink shadow-sm"
            aria-label={muted ? "Unmute hero film" : "Mute hero film"}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        ) : null}
      </>
    );
  }

  if (mediaType === "video") {
    return (
      <>
        <video
          key={src}
          src={active ? src : undefined}
          poster={poster || undefined}
          autoPlay
          muted={muted}
          loop
          playsInline
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
        {showMute && active ? (
          <button
            type="button"
            onClick={() => setMuted((value) => !value)}
            className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full bg-foam/90 text-ink shadow-sm"
            aria-label={muted ? "Unmute hero film" : "Mute hero film"}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        ) : null}
      </>
    );
  }

  return (
    <ProductImage
      src={src}
      alt={title}
      loading={active ? "eager" : "lazy"}
      fetchPriority={active ? "high" : undefined}
      className="h-full w-full"
    />
  );
}
