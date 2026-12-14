'use client';

import { useState } from 'react';
import { fmtDate } from '@/shared/lib/dates';
import { hasLink } from '@/shared/lib/format';
import type { YoutubeVideo } from '@/shared/types/domain';
import { Icon } from '@/shared/ui/Icon';

const VIDEO_ID_PATTERN = /^[\w-]{11}$/;

interface YouTubeCardProps {
  video: YoutubeVideo | null;
  channelUrl?: string;
}

/** Click-to-play facade: the thumbnail first, the privacy-friendly player only after a click. */
export function YouTubeCard({ video, channelUrl = '' }: YouTubeCardProps) {
  const [playing, setPlaying] = useState(false);

  if (!video || !VIDEO_ID_PATTERN.test(video.id || '')) {
    return (
      <div className="video-card sketch">
        <div className="video-card__thumb hatch">
          <Icon name="play" size={90} stroke={3} />
        </div>
        <p className="placeholder">[آخر فيديو يظهر هنا بعد ربط القناة]</p>
        {hasLink(channelUrl) ? (
          <a className="more" href={channelUrl}>
            افتح القناة ↗
          </a>
        ) : null}
      </div>
    );
  }

  const published = video.publishedAt ? fmtDate(String(video.publishedAt).slice(0, 10)) : '';

  return (
    <div className="video-card sketch">
      <div className="video-card__thumb">
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`}
            title={video.title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            className="video-card__btn"
            data-play
            aria-label={`شغّل الفيديو: ${video.title}`}
            onClick={() => setPlaying(true)}
          >
            {/* A plain <img>: the thumbnail is a remote YouTube image that must not go through the optimizer. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`}
              alt=""
              width={480}
              height={360}
              loading="lazy"
            />
            <span className="video-card__play">
              <Icon name="play" size={78} stroke={3} />
            </span>
          </button>
        )}
      </div>
      <p className="t-h4 video-card__title">{video.title}</p>
      <div className="cluster between">
        <span className="muted t-small">{published}</span>
        <a href={`https://www.youtube.com/watch?v=${video.id}`} rel="noopener" target="_blank">
          افتح على يوتيوب ↗
        </a>
      </div>
    </div>
  );
}
