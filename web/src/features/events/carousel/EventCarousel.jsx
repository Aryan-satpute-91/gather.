import React from 'react';
import InteractiveHoverButton from '../../../components/ui/InteractiveHoverButton.jsx';
import { cardSpotlightHandlers } from '../cardSpotlight.js';
import { eventPhoto } from '../eventPhotography.js';
import useReelMotion from './useReelMotion.js';

export default function EventCarousel({ events }) {
  const featured = events.slice(0, 12);
  // Repeat only as needed so the last card wraps offscreen even on ultrawide displays.
  const copies = featured.length > 1 ? Math.ceil(26 / featured.length) : 1;
  const slides = Array.from({ length: copies }, () => featured).flat();
  const { stage, track, canRotate, turn, followPoster, stageHandlers } = useReelMotion(slides.length);

  return (
    <section className="discovery-reel" aria-labelledby="discovery-title">
      <div className="reel-intro">
        <h1 id="discovery-title">Find your next event.</h1>
        <p>Browse concerts, workshops, sports, and more, and book tickets on Gather.</p>
        <InteractiveHoverButton as="a" className="reel-browse" href="#all-events" direction="down">See all events</InteractiveHoverButton>
      </div>
      <div
        className="reel-stage"
        ref={stage}
        aria-label="Featured events"
        {...stageHandlers}
      >
        <div className="reel-pool" aria-hidden="true"/>
        <div className="reel-track" ref={track}>
          {slides.map((event, index) => (
            <div
              className="reel-slide"
              key={`${event.id}-${Math.floor(index / featured.length)}`}
              style={{ '--event-photo': `url("${eventPhoto(event)}")` }}
            >
              <div className="reel-ground-shadow" aria-hidden="true"/>
              <a
                className="reel-poster spotlight-card"
                data-category={event.category}
                href={`#event-${event.id}`}
                aria-label={`View ${event.name}`}
                draggable={false}
                onClick={followPoster}
                {...cardSpotlightHandlers}
              >
                <span>{event.name}</span>
              </a>
              <div className="reel-mirror" aria-hidden="true"><div/></div>
            </div>
          ))}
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
