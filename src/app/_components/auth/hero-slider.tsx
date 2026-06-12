"use client";

import { useEffect, useState } from "react";

const slides = [
  {
    src: "/slides/inbox.svg",
    alt: "Emails being triaged automatically",
    caption: ["Your Gmail,", "on autopilot."],
  },
  {
    src: "/slides/calendar.svg",
    alt: "A calendar with perfectly placed events",
    caption: ["Every meeting,", "perfectly placed."],
  },
  {
    src: "/slides/sync.svg",
    alt: "Mail and calendar connected",
    caption: ["Mail and Calendar,", "always in sync."],
  },
];

const INTERVAL_MS = 4500;

export function HeroSlider() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const id = setInterval(
      () => setActive((i) => (i + 1) % slides.length),
      INTERVAL_MS
    );
    return () => clearInterval(id);
  }, []);

  return (
    <div className="absolute inset-0">
      {slides.map((slide, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={slide.src}
          src={slide.src}
          alt={slide.alt}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
            i === active ? "opacity-100" : "opacity-0"
          }`}
        />
      ))}

      <div className="absolute inset-x-0 bottom-0 space-y-6 p-7">
        <p
          key={active}
          className="animate-[fadeup_0.7s_ease] font-serif text-3xl leading-snug text-paper"
        >
          {slides[active]!.caption[0]}
          <br />
          <span className="italic">{slides[active]!.caption[1]}</span>
        </p>
        <div className="flex gap-1.5">
          {slides.map((slide, i) => (
            <button
              key={slide.src}
              type="button"
              aria-label={`Go to slide ${i + 1}`}
              onClick={() => setActive(i)}
              className={`h-1 rounded-full transition-all duration-500 ${
                i === active ? "w-10 bg-paper" : "w-6 bg-paper/30"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
