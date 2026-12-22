'use client';

import { LandingHero } from './landing/hero';
import { LandingFeatures } from './landing/features';
import { LandingSteps } from './landing/steps';
import { LandingPrompt } from './landing/prompt';
import { LandingFaq } from './landing/faq';
import { LandingAteliers } from './landing/ateliers';
import { LandingFinalCta } from './landing/final-cta';
import { LandingFooter } from './landing/footer';

/** Strona główna dla niezalogowanych: hero z makietą, bento funkcji, kroki, dwa atelier, CTA. */
export function Landing() {
  return (
    <div className="space-y-20 sm:space-y-28">
      <div>
        <LandingHero />
        <div className="mt-8">
          <LandingPrompt />
        </div>
      </div>
      <LandingFeatures />
      <LandingSteps />
      <LandingAteliers />
      <LandingFaq />
      <LandingFinalCta />
      <LandingFooter />
    </div>
  );
}
