import React from 'react';
import reelArt from '../../../assets/event-reel.webp';
import useReelMotion from './useReelMotion.js';

export default function EventCarousel({ events, theme }) {
  const featured = events.slice(0, 12);
  // Repeat only as needed so the last card wraps offscreen even on ultrawide displays.
  const copies = featured.length > 1 ? Math.ceil(26 / featured.length) : 1;
  const slides = Array.from({ length: copies }, () => featured).flat();
  const { stage, track, canRotate, turn, followPoster, stageHandlers } = useReelMotion(slides.length, theme);

  return (
    <section className="discovery-reel" aria-labelledby="discovery-title">
      <div className="reel-intro">
        <p className="reel-eyebrow">What’s on</p>
        <h1 id="discovery-title">Make a little room<br/> for wonder.</h1>
        <p>Find live music, workshops, and good reasons to get together.</p>
        <a className="button button-accent reel-browse" href="#all-events">See all events <span aria-hidden="true">↓</span></a>
      </div>
      <div
        className="reel-stage"
        ref={stage}
        aria-label="Featured events"
        {...stageHandlers}
      >
        <div className="reel-pool" aria-hidden="true"/>
        <div className="reel-track" ref={track} style={{ '--art': `url("${reelArt}")` }}>
          {slides.map((event, index) => {
            const tile = (index % featured.length) % 8;
            return (
              <div
                className="reel-slide"
                key={`${event.id}-${Math.floor(index / featured.length)}`}
                style={{ '--tile-x': `${tile % 4 * (100 / 3)}%`, '--tile-y': `${tile > 3 ? 100 : 0}%` }}
              >
                <div className="reel-ground-shadow" aria-hidden="true"/>
                <a
                  className="reel-poster"
                  href={`#event-${event.id}`}
                  aria-label={`View ${event.name}`}
                  draggable={false}
                  onClick={followPoster}
                >
                  <span>{event.name}</span>
                </a>
                <div className="reel-mirror" aria-hidden="true"><div/></div>
              </div>
            );
          })}
        </div>
      </div>
      {canRotate && <div className="reel-controls">
        <button className="button-icon" type="button" onClick={() => turn(-1)} aria-label="Previous featured event">←</button>
        <span>Drag to explore</span>
        <button className="button-icon" type="button" onClick={() => turn(1)} aria-label="Next featured event">→</button>
      </div>}
    </section>
  );
}
