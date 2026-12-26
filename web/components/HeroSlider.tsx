"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const SECONDS_PER_SLIDE = 8;

/** Everything one slide shows. The server prepares it in components/HomeView.tsx. */
export interface Slide {
  title: string;
  href: string;
  facts: string[];
  wideImage: string | null;
  phoneImage: string | null;
  nextShow: { time: string; cinema: string; details: string } | null;
}

export function HeroSlider({ slides }: { slides: Slide[] }) {
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(true);

  // Go to the next slide after 8 seconds, unless the visitor asked for less movement.
  useEffect(() => {
    const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!playing || lessMotion || slides.length < 2) return;
    const timer = setTimeout(
      () => setCurrent((current + 1) % slides.length), // after the last slide comes the first
      SECONDS_PER_SLIDE * 1000,
    );
    return () => clearTimeout(timer);
  }, [current, playing, slides.length]);

  const slide = slides[current];
  if (!slide) return null;

  function choose(index: number) {
    setCurrent(index);
    setPlaying(false); // stay on the slide the visitor chose
  }

  return (
    <section className="hero" aria-label="Featured movies">
      <SlideImage slide={slide} />
      <div className="hero-content">
        <div>
          <h2>
            <Link href={slide.href}>{slide.title}</Link>
          </h2>
          <p>{slide.facts.join(" · ")}</p>
        </div>

        <div className="hero-next">
          {slide.nextShow && (
            <>
              <p>Next show</p>
              <p className="hero-time">{slide.nextShow.time}</p>
              <p>{slide.nextShow.cinema}</p>
              <p>{slide.nextShow.details}</p>
            </>
          )}
          <Link href={`${slide.href}#showtimes`} className="button">
            Showtimes
          </Link>
        </div>

        {slides.length > 1 && (
          <div className="hero-buttons">
            {slides.map((item, index) => (
              <button
                key={item.href}
                type="button"
                aria-label={`${index + 1}: ${item.title}`}
                aria-current={index === current}
                onClick={() => choose(index)}
              >
                {index + 1}
              </button>
            ))}
            <button type="button" className="hero-pause" onClick={() => setPlaying(!playing)}>
              {playing ? "Pause" : "Play"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

/** Phones get the tall poster and wider screens get the wide picture. */
function SlideImage({ slide }: { slide: Slide }) {
  const image = slide.wideImage ?? slide.phoneImage;
  if (!image) return null;
  return (
    <picture>
      {slide.phoneImage && <source media="(max-width: 639px)" srcSet={slide.phoneImage} />}
      <img className="hero-image" src={image} alt="" fetchPriority="high" />
    </picture>
  );
}
