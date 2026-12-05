'use client';

import { useState } from 'react';
import Icon from './Icon';
import { fmtDate } from '@/lib/format';

export default function YouTubeCard({ video, channelUrl = '#' }) {
  const [playing, setPlaying] = useState(false);

  if (!video || !/^[\w-]{11}$/.test(video.id || '')) {
    return (
      <div className="video-card sketch">
        <div className="video-card__thumb hatch">
          <Icon name="play" size={90} stroke={3} />
        </div>
        <p className="placeholder">[آخر فيديو يظهر هنا بعد ربط القناة]</p>
        <a className="more" href={channelUrl}>
          افتح القناة ↗
        </a>
      </div>
    );
  }

  const d = video.publishedAt ? fmtDate(String(video.publishedAt).slice(0, 10)) : '';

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
        <span className="muted t-small">{d}</span>
        <a href={`https://www.youtube.com/watch?v=${video.id}`} rel="noopener" target="_blank">
          افتح على يوتيوب ↗
        </a>
      </div>
    </div>
  );
}
