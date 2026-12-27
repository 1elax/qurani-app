"use client";

import { PauseIcon, PlayIcon } from "@hugeicons/core-free-icons";
import { Icon } from "../ui/icon";
import { usePlayer, type Track } from "./player-provider";
import styles from "./play-button.module.scss";

/* Every listen on the site is this button. It feeds the one deck at the
   foot of the page, and turns into a pause the moment its own track is the
   one playing, so a page can never say "play" about a sound already on. */
export function PlayButton({
  track,
  label,
  queue,
  variant = "quiet",
  className,
}: {
  track: Track;
  label?: string;
  queue?: Track[];
  variant?: "solid" | "quiet" | "chip" | "icon";
  className?: string;
}) {
  const player = usePlayer();
  const current = player.track?.id === track.id;
  const playing = current && player.playing;

  const onClick = () => {
    if (current) {
      player.toggle();
      return;
    }
    player.play(track, queue);
  };

  if (variant === "icon") {
    return (
      <button
        type="button"
        className={`${styles.icon} ${className ?? ""}`}
        onClick={onClick}
        aria-label={label ?? `استمع إلى ${track.title}`}
        data-playing={playing ? "true" : undefined}
      >
        <Icon icon={playing ? PauseIcon : PlayIcon} size={16} strokeWidth={1.8} />
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`${styles.button} ${styles[variant]} ${className ?? ""}`}
      onClick={onClick}
      data-playing={playing ? "true" : undefined}
    >
      <Icon icon={playing ? PauseIcon : PlayIcon} size={17} strokeWidth={1.7} />
      <span>{label ?? (playing ? "إيقاف" : "استمع")}</span>
    </button>
  );
}
