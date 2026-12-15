import React from 'react';
import '../styles/home.css';

/**
 * Further landing page — based on the three original Illustrator SVG buttons.
 *
 * No separate navigation state is stored here: each button calls the existing
 * App onNavigate callback, so the rest of the medication/trip/access flow stays
 * connected to the user's current in-session plan.
 *
 * The artwork includes its own outlined shapes and converted-to-path text.
 * The image alt is intentionally empty because the button's aria-label
 * supplies its accessible name.
 */
const HOME_ACTIONS = [
  { id: 'medications', label: 'Medications', asset: '/home-actions/medications.svg' },
  { id: 'trip', label: 'Route', asset: '/home-actions/route.svg' },
  { id: 'access', label: 'Access planning', asset: '/home-actions/access-planning.svg' },
];

export default function HomePage({ onNavigate }) {
  return (
    <section className="further-landing" aria-labelledby="further-home-title">
      <div className="further-landing__frame">
        <button type="button" className="further-landing__brand further-logo-button"
          aria-label="Further — go to home" title="Go to home" onClick={() => onNavigate('home')}>
          <img src="/further_type_logo_orange.svg" alt="" aria-hidden="true" />
        </button>
        <header className="further-landing__intro">
          <h1 id="further-home-title">WELCOME.</h1>
          <p>You deserve to go on the adventure<br className="further-landing__line-break" /> of a lifetime. Let’s get started.</p>
        </header>
        <nav className="further-landing__artwork" aria-label="Choose where to begin">
          <span className="further-landing__triangle" aria-hidden="true" />
          {/* The artwork and the clipped tap targets are separate: cropping a
              button itself would cut off the Illustrator's curved outlines. */}
          {HOME_ACTIONS.map(({ id, asset }) => (
            <img
              key={`art-${id}`}
              className={`further-landing__sticker further-landing__sticker--${id}`}
              src={asset}
              alt=""
              aria-hidden="true"
              draggable="false"
            />
          ))}
          {HOME_ACTIONS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              className={`further-landing__action further-landing__action--${id}`}
              aria-label={`Open ${label}`}
              onClick={() => onNavigate(id)}
            />
          ))}
        </nav>
      </div>
    </section>
  );
}
