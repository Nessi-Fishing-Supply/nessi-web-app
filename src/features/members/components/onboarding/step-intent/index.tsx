'use client';

import React, { useState, useRef } from 'react';
import { HiShoppingBag } from 'react-icons/hi';
import { HiCurrencyDollar } from 'react-icons/hi';

import Button from '@/components/controls/button';
import useOnboardingStore from '@/features/members/stores/onboarding-store';
import type { OnboardingIntent } from '@/features/members/types/onboarding';

import StepShell from '@/features/members/components/onboarding/step-shell';
import optionCard from '@/features/members/components/option-card/option-card.module.scss';

const INTENT_OPTIONS: {
  value: OnboardingIntent;
  icon: React.ReactNode;
  title: string;
  description: string;
}[] = [
  {
    value: 'buyer',
    icon: <HiShoppingBag aria-hidden="true" />,
    title: "I'm Here to Buy",
    description: 'Browse and purchase fishing gear from other anglers.',
  },
  {
    value: 'seller',
    icon: <HiCurrencyDollar aria-hidden="true" />,
    title: 'I Want to Buy and Sell',
    description: 'List your gear for sale and shop from others.',
  },
];

export default function StepIntent() {
  const intentData = useOnboardingStore.use.intentData();
  const setIntentData = useOnboardingStore.use.setIntentData();
  const nextStep = useOnboardingStore.use.nextStep();
  const prevStep = useOnboardingStore.use.prevStep();

  const [selected, setSelected] = useState<OnboardingIntent | null>(intentData.intent);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const handleSelect = (value: OnboardingIntent) => {
    setSelected(value);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setIntentData({ intent: selected });
    nextStep();
  };

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    let nextIndex: number | null = null;

    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      nextIndex = (index + 1) % INTENT_OPTIONS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      nextIndex = (index - 1 + INTENT_OPTIONS.length) % INTENT_OPTIONS.length;
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSelect(INTENT_OPTIONS[index].value);
      return;
    }

    if (nextIndex !== null) {
      handleSelect(INTENT_OPTIONS[nextIndex].value);
      cardRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <StepShell
      title="How do you plan to use Nessi?"
      subtitle="You can change this any time in your account settings."
      onBack={prevStep}
      onSubmit={handleSubmit}
      footer={
        <Button type="submit" fullWidth disabled={!selected}>
          Next
        </Button>
      }
    >
      <div
        className={optionCard.cards}
        role="radiogroup"
        aria-label="How do you plan to use Nessi?"
      >
        {INTENT_OPTIONS.map((option, index) => {
          const isSelected = selected === option.value;
          return (
            <div
              key={option.value}
              ref={(el) => {
                cardRefs.current[index] = el;
              }}
              className={`${optionCard.card} ${isSelected ? optionCard.cardSelected : ''}`}
              role="radio"
              aria-checked={isSelected}
              tabIndex={isSelected || (!selected && index === 0) ? 0 : -1}
              onClick={() => handleSelect(option.value)}
              onKeyDown={(e) => handleKeyDown(e, index)}
            >
              <span className={optionCard.cardIcon}>{option.icon}</span>
              <span className={optionCard.cardTitle}>{option.title}</span>
              <span className={optionCard.cardDescription}>{option.description}</span>
            </div>
          );
        })}
      </div>
    </StepShell>
  );
}
